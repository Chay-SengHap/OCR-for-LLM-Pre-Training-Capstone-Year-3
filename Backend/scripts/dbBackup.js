import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import prisma from "../config/prisma.js";
import { r2, bucketName } from "../config/r2.js";
import { encryptBackupPayload, getEncryptionKey } from "./backupCrypto.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_BACKUP_DIR = path.resolve(__dirname, "../backups");
const R2_PREFIX = "db-backups/";
const MANIFEST_NAME = "manifest.json";

const KEEP_FULL = 4;
const KEEP_DIFFS = 14;
const KEEP_INCS = 72;
const ICT_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Formats a Date as an ISO-8601 string in Cambodia time (UTC+7 / +07:00),
 * e.g. "2026-12-06T12:45:19.123+07:00". Fully compatible with `new Date(...)`.
 */
function toIctIso(date) {
  const shifted = new Date(date.getTime() + ICT_OFFSET_MS);
  return shifted.toISOString().replace("Z", "+07:00");
}

/**
 * Formats a Date for readable filenames in Cambodia time,
 * e.g. "2026-12-06_12-45-19_ICT".
 */
function toIctFileStamp(date) {
  const shifted = new Date(date.getTime() + ICT_OFFSET_MS);
  const iso = shifted.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  return `${iso.slice(0, 10)}_${iso.slice(11, 19).replace(/:/g, "-")}_ICT`;
}

function parseArgs() {
  const args = process.argv.slice(2);
  let mode = "differential";
  let localOnly = false;
  let prune = false;

  for (const arg of args) {
    if (arg.startsWith("--mode=")) {
      mode = arg.split("=")[1].trim().toLowerCase();
    } else if (arg === "--local-only") {
      localOnly = true;
    } else if (arg === "--prune") {
      prune = true;
    }
  }

  if (!["full", "differential", "incremental"].includes(mode)) {
    throw new Error(
      `Invalid --mode="${mode}". Expected full, differential, or incremental.`
    );
  }
  return { mode, localOnly, prune };
}

function hasR2Config() {
  return Boolean(
    bucketName &&
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY
  );
}

async function streamToBuffer(body) {
  const chunks = [];
  for await (const chunk of body) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function loadManifest(useR2) {
  const empty = { lastFullAt: null, lastBackupAt: null, backups: [] };

  if (useR2) {
    try {
      const res = await r2.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: `${R2_PREFIX}${MANIFEST_NAME}`,
        })
      );
      const buf = await streamToBuffer(res.Body);
      return JSON.parse(buf.toString("utf8"));
    } catch (err) {
      if (err?.name !== "NoSuchKey" && err?.$metadata?.httpStatusCode !== 404) {
        console.warn("Warning: Could not read R2 manifest:", err.message);
      }
    }
  }

  const localPath = path.join(LOCAL_BACKUP_DIR, MANIFEST_NAME);
  if (fs.existsSync(localPath)) {
    return JSON.parse(fs.readFileSync(localPath, "utf8"));
  }
  return empty;
}

async function saveManifest(manifest, useR2) {
  fs.mkdirSync(LOCAL_BACKUP_DIR, { recursive: true });
  const json = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(path.join(LOCAL_BACKUP_DIR, MANIFEST_NAME), json, "utf8");

  if (useR2) {
    await r2.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: `${R2_PREFIX}${MANIFEST_NAME}`,
        Body: Buffer.from(json, "utf8"),
        ContentType: "application/json",
      })
    );
  }
}

async function exportTables(sinceDate) {
  const whereCreated = sinceDate ? { createdAt: { gte: sinceDate } } : undefined;
  const whereUpdated = sinceDate ? { updatedAt: { gte: sinceDate } } : undefined;
  const whereEdited = sinceDate ? { editedAt: { gte: sinceDate } } : undefined;

  const [
    users,
    assignments,
    reviewAssignments,
    images,
    annotations,
    annotationHistory,
  ] = await Promise.all([
    prisma.user.findMany({ where: whereCreated, orderBy: { createdAt: "asc" } }),
    prisma.assignment.findMany({
      where: whereCreated,
      orderBy: { createdAt: "asc" },
    }),
    prisma.reviewAssignment.findMany({
      where: whereCreated,
      orderBy: { createdAt: "asc" },
    }),
    prisma.image.findMany({ where: whereCreated, orderBy: { id: "asc" } }),
    prisma.annotation.findMany({
      where: whereUpdated,
      orderBy: { updatedAt: "asc" },
    }),
    prisma.annotationHistory.findMany({
      where: whereEdited,
      orderBy: { editedAt: "asc" },
    }),
  ]);

  return {
    users,
    assignments,
    reviewAssignments,
    images,
    annotations,
    annotationHistory,
  };
}

async function pruneOldBackups(manifest, useR2) {
  const fulls = manifest.backups.filter((b) => b.mode === "full");
  const diffs = manifest.backups.filter((b) => b.mode === "differential");
  const incs = manifest.backups.filter((b) => b.mode === "incremental");

  const expiredFulls = fulls.slice(0, Math.max(0, fulls.length - KEEP_FULL));
  const keptFulls = fulls.slice(-KEEP_FULL);
  const oldestKeptFullTime = keptFulls[0]?.createdAt
    ? new Date(keptFulls[0].createdAt).getTime()
    : 0;

  const isOrphaned = (item) =>
    oldestKeptFullTime > 0 &&
    new Date(item.createdAt).getTime() < oldestKeptFullTime;

  const expiredDiffs = diffs.filter(
    (d, idx) => idx < diffs.length - KEEP_DIFFS || isOrphaned(d)
  );
  const expiredIncs = incs.filter(
    (inc, idx) => idx < incs.length - KEEP_INCS || isOrphaned(inc)
  );

  const toDelete = [...expiredFulls, ...expiredDiffs, ...expiredIncs];
  if (toDelete.length === 0) return manifest;

  const deleteNames = new Set(toDelete.map((b) => b.file));
  for (const item of toDelete) {
    const localFile = path.join(LOCAL_BACKUP_DIR, item.file);
    if (fs.existsSync(localFile)) {
      fs.unlinkSync(localFile);
    }
    if (useR2) {
      await r2.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: `${R2_PREFIX}${item.file}`,
        })
      );
    }
  }

  console.log(`Pruned ${toDelete.length} expired backup file(s).`);
  return {
    ...manifest,
    backups: manifest.backups.filter((b) => !deleteNames.has(b.file)),
  };
}

async function main() {
  const { mode: requestedMode, localOnly, prune } = parseArgs();

  // Validate encryption key before querying database
  getEncryptionKey();

  const useR2 = !localOnly && hasR2Config();
  if (!localOnly && !useR2) {
    console.warn(
      "Notice: R2 credentials are incomplete. Saving encrypted backup locally only."
    );
  }

  let manifest = await loadManifest(useR2);
  let effectiveMode = requestedMode;
  let sinceDate = null;

  if (effectiveMode === "differential") {
    if (!manifest.lastFullAt) {
      console.log("No prior full backup found. Promoting to FULL backup.");
      effectiveMode = "full";
    } else {
      sinceDate = new Date(manifest.lastFullAt);
    }
  } else if (effectiveMode === "incremental") {
    if (!manifest.lastBackupAt) {
      console.log("No prior backup found. Promoting to FULL backup.");
      effectiveMode = "full";
    } else {
      sinceDate = new Date(manifest.lastBackupAt);
    }
  }

  const startedAt = new Date();
  const startedAtIso = toIctIso(startedAt);
  const sinceIso = sinceDate ? toIctIso(sinceDate) : null;

  console.log(
    `Starting ${effectiveMode.toUpperCase()} encrypted backup${
      sinceIso ? ` (changes since ${sinceIso})` : ""
    }...`
  );

  const tables = await exportTables(sinceDate);
  const counts = Object.fromEntries(
    Object.entries(tables).map(([k, arr]) => [k, arr.length])
  );
  const totalRows = Object.values(counts).reduce((a, b) => a + b, 0);

  if (effectiveMode === "incremental" && totalRows === 0) {
    console.log("No changes since last backup. Skipping empty incremental file.");
    return;
  }

  const payload = {
    version: 1,
    mode: effectiveMode,
    createdAt: startedAtIso,
    since: sinceIso,
    baseFullAt: effectiveMode === "full" ? startedAtIso : manifest.lastFullAt,
    counts,
    tables,
  };

  const encryptedBuffer = encryptBackupPayload(payload);
  const stamp = toIctFileStamp(startedAt);
  const fileName = `${effectiveMode}_${stamp}.json.gz.enc`;

  fs.mkdirSync(LOCAL_BACKUP_DIR, { recursive: true });
  fs.writeFileSync(path.join(LOCAL_BACKUP_DIR, fileName), encryptedBuffer);

  if (useR2) {
    await r2.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: `${R2_PREFIX}${fileName}`,
        Body: encryptedBuffer,
        ContentType: "application/octet-stream",
      })
    );
  }

  manifest.backups.push({
    file: fileName,
    mode: effectiveMode,
    createdAt: startedAtIso,
    since: sinceIso,
    bytes: encryptedBuffer.length,
    counts,
  });

  if (effectiveMode === "full") {
    manifest.lastFullAt = startedAtIso;
  }
  manifest.lastBackupAt = startedAtIso;

  if (prune) {
    manifest = await pruneOldBackups(manifest, useR2);
  }

  await saveManifest(manifest, useR2);

  const sizeKB = (encryptedBuffer.length / 1024).toFixed(1);
  console.log(
    `Backup complete: ${fileName} (${sizeKB} KB encrypted, ${totalRows} rows)`
  );
  console.log("Row counts:", counts);
  console.log(
    `Storage: local (${LOCAL_BACKUP_DIR})${useR2 ? ` + R2 (${R2_PREFIX})` : ""}`
  );
}

main()
  .catch((err) => {
    console.error("Backup failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(process.exitCode || 0);
  });
