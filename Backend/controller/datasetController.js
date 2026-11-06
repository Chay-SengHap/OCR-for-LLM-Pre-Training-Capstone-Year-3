import multer from "multer";
import { PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { r2, bucketName } from "../config/r2.js";
import prisma from "../config/prisma.js";
import { optimizeImage } from "../utils/imageOptimizer.js";

// ─── Multer: in-memory storage (no disk writes) ───────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,   // 50 MB per file max
    fieldSize: 50 * 1024 * 1024,  // 50 MB per text field (prevents LIMIT_FIELD_VALUE)
    fieldNameSize: 1000,
    files: 600,                   // up to 600 files per request
  },
});

export const multerMiddleware = (req, res, next) => {
  upload.fields([{ name: "images", maxCount: 600 }])(req, res, (err) => {
    if (err) {
      console.error("[DatasetUpload] Multer error:", err);
      if (err instanceof multer.MulterError) {
        return res.status(400).json({
          message: `Upload error (${err.code}): ${err.message}${err.field ? ` in field '${err.field}'` : ""}`,
        });
      }
      return res.status(400).json({ message: err.message || "File upload processing failed" });
    }
    next();
  });
};

// ─── In-memory SSE progress store ─────────────────────────────────────────────
// Map<sessionId, { total, done, skipped, failed, clients: Set<res> }>
const progressStore = new Map();

function emitProgress(sessionId, payload) {
  const entry = progressStore.get(sessionId);
  if (!entry) return;
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of entry.clients) {
    try { client.write(data); } catch (_) {}
  }
}

// Cleanup session after 30 minutes
function scheduleCleanup(sessionId) {
  setTimeout(() => progressStore.delete(sessionId), 30 * 60 * 1000);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function existsInR2(key) {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: bucketName, Key: key }));
    return true;
  } catch {
    return false;
  }
}

function getContentType(filename) {
  const ext = filename.split(".").pop().toLowerCase();
  const map = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
  return map[ext] || "image/png";
}

// ─── Worker: process a single file ────────────────────────────────────────────
async function processFile(file, labelMap, sessionId, counters) {
  const filename = file.originalname;
  const r2Key = `images/${filename}`;
  const label = labelMap.get(filename) || { book_id: "unknown", content: "" };

  try {
    // 1. Upload to R2 (skip if already exists)
    const alreadyInR2 = await existsInR2(r2Key);
    if (!alreadyInR2) {
      const { buffer: optimized } = await optimizeImage(file.buffer);
      await r2.send(new PutObjectCommand({
        Bucket: bucketName,
        Key: r2Key,
        Body: optimized,
        ContentType: getContentType(filename),
      }));
    }

    // 2. Insert DB record (skip if already exists)
    const existing = await prisma.image.findFirst({ where: { path: r2Key } });
    if (!existing) {
      await prisma.image.create({
        data: {
          bookId: String(label.book_id || "unknown").slice(0, 100),
          path: r2Key,
          content: label.content || "",
          annotation: { create: { status: "PENDING" } },
        },
      });
      counters.uploaded++;
    } else {
      counters.skipped++;
    }
  } catch (err) {
    console.error(`[DatasetUpload] Error processing ${filename}:`, err.message);
    counters.failed++;
  }

  counters.done++;
  emitProgress(sessionId, {
    type: "progress",
    done: counters.done,
    total: counters.total,
    uploaded: counters.uploaded,
    skipped: counters.skipped,
    failed: counters.failed,
    current: filename,
  });
}

// ─── Run with concurrency limit ───────────────────────────────────────────────
async function runConcurrent(tasks, concurrency) {
  const queue = [...tasks];
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length > 0) {
      const task = queue.shift();
      if (task) await task();
    }
  });
  await Promise.all(workers);
}

// ─── POST /api/admin/upload-dataset ───────────────────────────────────────────
/**
 * Accepts:
 *   - multipart field "images[]" — image files (up to 600 per request)
 *   - multipart field "labels"   — JSON string of [{ filename, book_id, content }]
 *   - multipart field "sessionId" — UUID for SSE channel
 *   - multipart field "batchIndex" — which batch this is (0-based)
 *   - multipart field "totalBatches" — total number of batches
 *   - multipart field "totalFiles" — total image count across all batches
 */
export async function uploadDataset(req, res) {
  try {
    const sessionId = req.body.sessionId;
    const batchIndex = parseInt(req.body.batchIndex || "0", 10);
    const totalBatches = parseInt(req.body.totalBatches || "1", 10);
    const totalFiles = parseInt(req.body.totalFiles || "0", 10);

    if (!sessionId) {
      return res.status(400).json({ message: "sessionId is required." });
    }

    // Parse label map from JSON string
    let labelMap = new Map();
    try {
      const labels = JSON.parse(req.body.labels || "[]");
      for (const l of labels) {
        const fn = l.path ? l.path.split("/").pop() : l.filename;
        if (fn) labelMap.set(fn, { book_id: l.book_id || "unknown", content: l.content || "" });
      }
    } catch (e) {
      console.warn("[DatasetUpload] Failed to parse labels:", e.message);
    }

    const files = req.files?.images || [];

    // Initialize or update progress store on first batch (PRESERVE existing clients Set!)
    if (!progressStore.has(sessionId)) {
      progressStore.set(sessionId, {
        total: totalFiles,
        done: 0,
        uploaded: 0,
        skipped: 0,
        failed: 0,
        clients: new Set(),
      });
      scheduleCleanup(sessionId);
    } else if (batchIndex === 0) {
      const existing = progressStore.get(sessionId);
      existing.total = totalFiles;
      existing.done = 0;
      existing.uploaded = 0;
      existing.skipped = 0;
      existing.failed = 0;
    }

    const entry = progressStore.get(sessionId);
    if (!entry) {
      return res.status(400).json({ message: "Session not found." });
    }

    // Process batch with concurrent workers
    const counters = entry;
    const tasks = files.map((file) => () => processFile(file, labelMap, sessionId, counters));
    await runConcurrent(tasks, 5);

    const isLastBatch = batchIndex === totalBatches - 1;

    // If this is the last batch, send "done" event
    if (isLastBatch) {
      emitProgress(sessionId, {
        type: "done",
        uploaded: counters.uploaded,
        skipped: counters.skipped,
        failed: counters.failed,
        total: counters.total,
      });
    }

    // Return full batch completion status in HTTP response
    return res.status(200).json({
      message: `Batch ${batchIndex + 1}/${totalBatches} completed.`,
      sessionId,
      batchIndex,
      totalBatches,
      isDone: isLastBatch,
      done: counters.done,
      total: counters.total,
      uploaded: counters.uploaded,
      skipped: counters.skipped,
      failed: counters.failed,
    });
  } catch (err) {
    console.error("[DatasetUpload] Unhandled upload error:", err);
    return res.status(500).json({ message: err.message || "Failed to process dataset batch" });
  }
}

// ─── GET /api/admin/upload-dataset/progress/:sessionId ────────────────────────
/**
 * Server-Sent Events endpoint. The browser opens this connection and receives
 * live progress updates as the backend uploads images to R2 + Prisma.
 */
export async function getUploadProgress(req, res) {
  const { sessionId } = req.params;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // Disable nginx buffering
  res.flushHeaders();

  // Register client — create entry if it doesn't exist yet (SSE opened before first batch)
  if (!progressStore.has(sessionId)) {
    progressStore.set(sessionId, {
      total: 0,
      done: 0,
      uploaded: 0,
      skipped: 0,
      failed: 0,
      clients: new Set(),
    });
    scheduleCleanup(sessionId);
  }

  const entry = progressStore.get(sessionId);
  entry.clients.add(res);

  // Send an initial connected event
  res.write(`data: ${JSON.stringify({ type: "connected", sessionId })}\n\n`);

  // Immediately push current snapshot if work has already happened or is completed
  if (entry.total > 0 || entry.done > 0) {
    res.write(`data: ${JSON.stringify({
      type: entry.done >= entry.total && entry.total > 0 ? "done" : "progress",
      done: entry.done,
      total: entry.total,
      uploaded: entry.uploaded,
      skipped: entry.skipped,
      failed: entry.failed,
    })}\n\n`);
  }

  // Heartbeat every 15s to keep connection alive through proxies/firewalls
  const heartbeat = setInterval(() => {
    try { res.write(": heartbeat\n\n"); } catch (_) {}
  }, 15000);

  req.on("close", () => {
    clearInterval(heartbeat);
    entry.clients.delete(res);
  });
}
