
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const requiredEnv = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const bucket = process.env.R2_BUCKET_NAME;

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

async function testUpload(imagePath) {
  try {
    // 1. Read the local image
    const imageBuffer = await readFile(imagePath);
    const fileName = path.basename(imagePath);
    const extension = path.extname(fileName).toLowerCase();

    const contentTypes = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
    };

    const contentType = contentTypes[extension];

    if (!contentType) {
      throw new Error("Unsupported image extension.");
    }

    // Unique object key prevents overwriting an existing object
    const objectKey = `test-uploads/${randomUUID()}-${fileName}`;

    console.log("Image:", fileName);
    console.log("Size:", imageBuffer.length, "bytes");
    console.log("Uploading to private R2 bucket...");

    // 2. Upload image
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: imageBuffer,
        ContentType: contentType,
      })
    );

    console.log("Upload successful!");

    // 3. Verify the object exists and inspect its metadata
    const metadata = await s3.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      })
    );

    console.log("Object verification successful!");
    console.log("Object key:", objectKey);
    console.log("Stored size:", metadata.ContentLength, "bytes");
    console.log("Content type:", metadata.ContentType);

    // 4. Generate a temporary authorized download URL
    const signedUrl = await getSignedUrl(
      s3,
      new (await import("@aws-sdk/client-s3")).GetObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      }),
      { expiresIn: 60 }
    );

    console.log("\nTemporary access URL (valid for 60 seconds):");
    console.log(signedUrl);
    console.log("\nTest complete. Keep this URL private.");
  } catch (error) {
    console.error("Test failed:", error.message);
    process.exitCode = 1;
  } finally {
    s3.destroy();
  }
}

const imagePath = process.argv[2];

if (!imagePath) {
  console.error(
    'Usage: node test_r2_upload.js "./images/sample.png"'
  );
  process.exitCode = 1;
} else {
  await testUpload(imagePath);
}
