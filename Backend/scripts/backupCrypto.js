import crypto from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";

const MAGIC = Buffer.from("OCRB"); // 4-byte file signature
const IV_LENGTH = 12; // 96-bit IV for AES-256-GCM
const TAG_LENGTH = 16; // 128-bit GCM auth tag

/**
 * Derives a 32-byte AES-256 key from BACKUP_ENCRYPTION_KEY.
 * Accepts a 64-character hex string directly, or hashes a strong passphrase (>= 24 chars).
 */
export function getEncryptionKey() {
  const raw = (process.env.BACKUP_ENCRYPTION_KEY || "").trim();
  if (!raw) {
    throw new Error(
      "BACKUP_ENCRYPTION_KEY is missing. Generate one with:\n" +
        '  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  if (raw.length < 24) {
    throw new Error(
      "BACKUP_ENCRYPTION_KEY must be a 64-char hex string or at least 24 characters long."
    );
  }
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

/**
 * Compresses a JSON-serializable payload with gzip and encrypts it with AES-256-GCM.
 * Output layout: [MAGIC (4B)][IV (12B)][AUTH_TAG (16B)][CIPHERTEXT]
 */
export function encryptBackupPayload(payload) {
  const key = getEncryptionKey();
  const compressed = gzipSync(Buffer.from(JSON.stringify(payload), "utf8"), {
    level: 9,
  });

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([MAGIC, iv, authTag, encrypted]);
}

/**
 * Verifies the GCM auth tag, decrypts, and decompresses an encrypted backup buffer.
 */
export function decryptBackupPayload(buffer) {
  const minLen = MAGIC.length + IV_LENGTH + TAG_LENGTH;
  if (!Buffer.isBuffer(buffer) || buffer.length <= minLen) {
    throw new Error("Invalid backup file: buffer is too small.");
  }
  if (!buffer.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Invalid backup file: unrecognized file header.");
  }

  const key = getEncryptionKey();
  const ivStart = MAGIC.length;
  const tagStart = ivStart + IV_LENGTH;
  const dataStart = tagStart + TAG_LENGTH;

  const iv = buffer.subarray(ivStart, tagStart);
  const authTag = buffer.subarray(tagStart, dataStart);
  const ciphertext = buffer.subarray(dataStart);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const compressed = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  const jsonText = gunzipSync(compressed).toString("utf8");
  return JSON.parse(jsonText);
}
