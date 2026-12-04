import express from "express";
import { authenticate } from "../middleware/auth.js";
import {
  getAssignedImages,
  saveAnnotation,
  getMyReviewSummary,
  getAssignedReviewImages,
  saveReviewDecision,
  getMyRevisionMessages,
  updateOriginalContent,
} from "../controller/imageController.js";

const router = express.Router();

// GET /api/images/assigned - Get assigned images (up to 15 per page) for authenticated annotator
router.get("/assigned", authenticate, getAssignedImages);

// POST /api/images/save-annotation - Save corrected OCR ground-truth text to annotations table
router.post("/save-annotation", authenticate, saveAnnotation);

// PUT /api/images/original-content - Overwrite stored original OCR text for an image
router.put("/original-content", authenticate, updateOriginalContent);

// GET /api/images/revisions - Get unresolved revision feedback messages for authenticated annotator
router.get("/revisions", authenticate, getMyRevisionMessages);

// Reviewer routes
router.get("/reviews/summary", authenticate, getMyReviewSummary);
router.get("/reviews/assigned", authenticate, getAssignedReviewImages);
router.post("/reviews/decision", authenticate, saveReviewDecision);

export default router;
