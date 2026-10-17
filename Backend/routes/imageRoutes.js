import express from "express";
import { authenticate } from "../middleware/auth.js";
import { getAssignedImages, saveAnnotation } from "../controller/imageController.js";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, bucketName } from "../config/r2.js";

const router = express.Router();

// GET /api/images/assigned - Get assigned images (5 per page) for authenticated annotator
router.get("/assigned", authenticate, getAssignedImages);

// POST /api/images/save-annotation - Save corrected OCR ground-truth text to annotations table
router.post("/save-annotation", authenticate, saveAnnotation);

// Backward compatibility: fetch signed URL for arbitrary key or test
router.get("/page-1", async (req, res) => {
  try {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: "test-uploads/fd978533-60d8-4df8-8cb3-7d1bcb095f14-sample.png",
    });

    const imageUrl = await getSignedUrl(r2, command);
    res.json({ imageUrl });
  } catch (error) {
    console.error("R2 error:", error);
    res.status(500).json({ message: "Could not fetch image" });
  }
});

export default router;
