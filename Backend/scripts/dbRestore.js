import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import prisma from "../config/prisma.js";
import { r2, bucketName } from "../config/r2.js";
import { decryptBackupPayload, getEncryptionKey } from "./backupCrypto.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_BACKUP_DIR = path.resolve(__dirname, "../backups");
const R2_PREFIX = "db-backups/";
const MANIFEST_NAME = "manifest.json";

function parseArgs() {
  const args = process.argv.slice(2);
  let listOnly = false;
  let latest = false;
  let file = null;
  let yes = false;
  let localOnly = false;

  for (const arg of args) {
    if (arg === "--list") listOnly = true;
    else if (arg === "--latest") latest = true;
    else if (arg.startsWith("--file=")) file = arg.split("=")[1].trim();
    else if (arg === "--yes" || arg === "-y") yes = true;
    else if (arg === "--local-only") localOnly = true;
  }

  if (!listOnly && !latest && !file) {
    listOnly = true;
  }
  return { listOnly, latest, file, yes, localOnly };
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
  return { lastFullAt: null, lastBackupAt: null, backups: [] };
}

async function fetchBackupBuffer(fileName, useR2) {
  const localPath = path.join(LOCAL_BACKUP_DIR, fileName);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }
  if (useR2) {
    const res = await r2.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: `${R2_PREFIX}${fileName}`,
      })
    );
    return streamToBuffer(res.Body);
  }
  throw new Error(`Backup file not found locally or in R2: ${fileName}`);
}

/**
 * Resolves the minimal ordered restore chain to reach the target backup:
 *   - Full backup -> [full]
 *   - Differential -> [latest full before it, differential]
 *   - Incremental -> [latest full before it, (optional latest diff), ...incrementals after that]
 */
function buildRestoreChain(manifest, targetFile, latest) {
  const backups = [...(manifest.backups || [])].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );
  if (backups.length === 0) {
    throw new Error("No backups found in manifest.");
  }

  const targetIdx = latest
    ? backups.length - 1
    : backups.findIndex((b) => b.file === targetFile);

  if (targetIdx === -1) {
    // Allow restoring a standalone encrypted file even if missing from manifest
    return [{ file: targetFile, mode: "standalone" }];
  }

  const target = backups[targetIdx];
  if (target.mode === "full") return [target];

  // Find nearest preceding full backup
  let fullIdx = -1;
  for (let i = targetIdx; i >= 0; i--) {
    if (backups[i].mode === "full") {
      fullIdx = i;
      break;
    }
  }
  if (fullIdx === -1) {
    throw new Error(
      `Cannot restore ${target.file}: no preceding FULL backup found.`
    );
  }

  if (target.mode === "differential") {
    return [backups[fullIdx], target];
  }

  // Incremental: start from full (or latest differential before target), then apply incrementals
  let baseIdx = fullIdx;
  for (let i = targetIdx - 1; i > fullIdx; i--) {
    if (backups[i].mode === "differential") {
      baseIdx = i;
      break;
    }
  }

  const chain = [backups[fullIdx]];
  if (baseIdx !== fullIdx) {
    chain.push(backups[baseIdx]);
  }
  for (let i = baseIdx + 1; i <= targetIdx; i++) {
    if (backups[i].mode === "incremental") {
      chain.push(backups[i]);
    }
  }
  return chain;
}

async function applyBackupPayload(payload) {
  const { tables } = payload;

  for (const u of tables.users || []) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        username: u.username,
        email: u.email,
        passwordHash: u.passwordHash,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        isActive: u.isActive,
      },
      create: {
        id: u.id,
        username: u.username,
        email: u.email,
        passwordHash: u.passwordHash,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        isActive: u.isActive,
        createdAt: new Date(u.createdAt),
      },
    });
  }

  for (const a of tables.assignments || []) {
    await prisma.assignment.upsert({
      where: { id: a.id },
      update: {
        startIndex: a.startIndex,
        endIndex: a.endIndex,
        type: a.type,
        creatorId: a.creatorId,
        assigneeId: a.assigneeId,
      },
      create: {
        id: a.id,
        startIndex: a.startIndex,
        endIndex: a.endIndex,
        type: a.type,
        creatorId: a.creatorId,
        assigneeId: a.assigneeId,
        createdAt: new Date(a.createdAt),
      },
    });
  }

  for (const ra of tables.reviewAssignments || []) {
    await prisma.reviewAssignment.upsert({
      where: { id: ra.id },
      update: {
        startIndex: ra.startIndex,
        endIndex: ra.endIndex,
        annotatorId: ra.annotatorId,
        reviewerId: ra.reviewerId,
        creatorId: ra.creatorId,
        status: ra.status,
      },
      create: {
        id: ra.id,
        startIndex: ra.startIndex,
        endIndex: ra.endIndex,
        annotatorId: ra.annotatorId,
        reviewerId: ra.reviewerId,
        creatorId: ra.creatorId,
        status: ra.status,
        createdAt: new Date(ra.createdAt),
      },
    });
  }

  for (const img of tables.images || []) {
    await prisma.image.upsert({
      where: { id: img.id },
      update: {
        bookId: img.bookId,
        path: img.path,
        content: img.content,
      },
      create: {
        id: img.id,
        bookId: img.bookId,
        path: img.path,
        content: img.content,
        createdAt: new Date(img.createdAt),
      },
    });
  }

  // Keep Image autoincrement sequence synchronized after explicit ID inserts
  if ((tables.images || []).length > 0) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('images', 'id'), COALESCE((SELECT MAX(id) FROM images), 1))`
    );
  }

  for (const ann of tables.annotations || []) {
    await prisma.annotation.upsert({
      where: { id: ann.id },
      update: {
        correctedContent: ann.correctedContent,
        status: ann.status,
        correctedAt: ann.correctedAt ? new Date(ann.correctedAt) : null,
        imageId: ann.imageId,
        userId: ann.userId,
        reviewerId: ann.reviewerId,
        reviewNotes: ann.reviewNotes,
        reviewedAt: ann.reviewedAt ? new Date(ann.reviewedAt) : null,
      },
      create: {
        id: ann.id,
        correctedContent: ann.correctedContent,
        status: ann.status,
        correctedAt: ann.correctedAt ? new Date(ann.correctedAt) : null,
        updatedAt: new Date(ann.updatedAt),
        imageId: ann.imageId,
        userId: ann.userId,
        reviewerId: ann.reviewerId,
        reviewNotes: ann.reviewNotes,
        reviewedAt: ann.reviewedAt ? new Date(ann.reviewedAt) : null,
      },
    });
  }

  if ((tables.annotationHistory || []).length > 0) {
    await prisma.annotationHistory.createMany({
      data: tables.annotationHistory.map((h) => ({
        id: h.id,
        oldText: h.oldText,
        newText: h.newText,
        action: h.action,
        notes: h.notes,
        editedAt: new Date(h.editedAt),
        annotationId: h.annotationId,
      })),
      skipDuplicates: true,
    });
  }
}

async function main() {
  const { listOnly, latest, file, yes, localOnly } = parseArgs();
  const useR2 = !localOnly && hasR2Config();
  const manifest = await loadManifest(useR2);

  if (listOnly) {
    if (!manifest.backups?.length) {
      console.log("No backups found.");
      return;
    }
    console.log("Available encrypted backups:");
    for (const b of manifest.backups) {
      const kb = ((b.bytes || 0) / 1024).toFixed(1);
      const total = Object.values(b.counts || {}).reduce((s, n) => s + n, 0);
      console.log(
        `  - [${b.mode.toUpperCase().padEnd(12)}] ${b.file} (${kb} KB, ${total} rows)`
      );
    }
    console.log("\nRestore latest with: npm run db:restore -- --latest --yes");
    return;
  }

  getEncryptionKey();
  const chain = buildRestoreChain(manifest, file, latest);

  console.log("Restore chain (in order):");
  chain.forEach((step, idx) => console.log(`  ${idx + 1}. ${step.file}`));

  if (!yes) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await rl.question(
      "\nThis will upsert records into your database. Type 'RESTORE' to continue: "
    );
    rl.close();
    if (answer.trim() !== "RESTORE") {
      console.log("Restore cancelled.");
      return;
    }
  }

  for (const step of chain) {
    console.log(`Downloading & decrypting ${step.file}...`);
    const encBuf = await fetchBackupBuffer(step.file, useR2);
    const payload = decryptBackupPayload(encBuf);
    console.log(`Applying ${step.file}...`);
    await applyBackupPayload(payload);
  }

  console.log("Database restore completed successfully.");
}

main()
  .catch((err) => {
    console.error("Restore failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(process.exitCode || 0);
  });
