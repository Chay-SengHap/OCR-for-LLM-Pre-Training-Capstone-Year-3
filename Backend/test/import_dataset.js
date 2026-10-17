import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { r2, bucketName } from "../config/r2.js";
import prisma from "../config/prisma.js";

const DATASET_DIR = path.resolve(import.meta.dirname, "Test 100 dataset");
const JSONL_PATH = path.join(DATASET_DIR, "test-labels.jsonl");
const IMAGES_DIR = path.join(DATASET_DIR, "images");

// Concurrency limit for uploads
const CONCURRENCY = 5;

async function checkObjectExists(key) {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: bucketName, Key: key }));
    return true;
  } catch (err) {
    if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
      return false;
    }
    // If permission or other error, fallback to re-uploading
    return false;
  }
}

async function uploadToR2(localFilePath, objectKey) {
  const fileBuffer = await readFile(localFilePath);
  const ext = path.extname(localFilePath).toLowerCase();
  const contentType = ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "application/octet-stream";

  await r2.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: objectKey,
      Body: fileBuffer,
      ContentType: contentType,
    })
  );
}

async function runWorker(tasks, workerId) {
  while (tasks.length > 0) {
    const task = tasks.shift();
    if (!task) break;

    const { index, total, item } = task;
    const fileName = path.basename(item.path);
    const localImgPath = path.join(IMAGES_DIR, fileName);
    const r2Key = `images/${fileName}`;

    try {
      // 1. Upload to R2 if not already uploaded
      const exists = await checkObjectExists(r2Key);
      if (!exists) {
        await uploadToR2(localImgPath, r2Key);
        console.log(`[${index}/${total}] (Worker ${workerId}) ☁️  Uploaded to R2: ${r2Key}`);
      } else {
        console.log(`[${index}/${total}] (Worker ${workerId}) ⏩ Already in R2: ${r2Key}`);
      }

      // 2. Insert into PostgreSQL DB via Prisma if not already inserted
      const existingDbRecord = await prisma.image.findFirst({
        where: { path: r2Key },
      });

      if (!existingDbRecord) {
        const created = await prisma.image.create({
          data: {
            bookId: item.book_id,
            path: r2Key,
            content: item.content,
            annotation: {
              create: {
                status: "PENDING",
              },
            },
          },
        });
        console.log(`[${index}/${total}] (Worker ${workerId}) 🗄️  Saved to DB: ID ${created.id}`);
      } else {
        console.log(`[${index}/${total}] (Worker ${workerId}) ⏩ Already in DB: ID ${existingDbRecord.id}`);
      }
    } catch (err) {
      console.error(`❌ [${index}/${total}] Error processing ${fileName}:`, err.message);
    }
  }
}

async function main() {
  console.log("=== Starting Import of 100 Dataset ===");
  console.log("Target R2 Bucket:", bucketName);

  if (!fs.existsSync(JSONL_PATH)) {
    throw new Error(`JSONL file not found at: ${JSONL_PATH}`);
  }

  const rawLines = fs.readFileSync(JSONL_PATH, "utf-8").trim().split("\n").filter(Boolean);
  console.log(`Found ${rawLines.length} items in JSONL file.`);

  const tasks = rawLines.map((line, idx) => ({
    index: idx + 1,
    total: rawLines.length,
    item: JSON.parse(line),
  }));

  // Start concurrent workers
  const workers = Array.from({ length: CONCURRENCY }, (_, i) => runWorker(tasks, i + 1));
  await Promise.all(workers);

  const totalInDb = await prisma.image.count();
  const totalAnnotations = await prisma.annotation.count();

  console.log("\n=== Import Completed Successfully ===");
  console.log(`Total Images in DB: ${totalInDb}`);
  console.log(`Total Annotations in DB: ${totalAnnotations}`);
}

main()
  .catch((e) => {
    console.error("Migration failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    r2.destroy();
  });
