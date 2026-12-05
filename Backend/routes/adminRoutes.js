import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import {
  getOverview,
  getAnnotators,
  getAnnotatorsForReview,
  createAnnotator,
  updateAnnotator,
  deleteAnnotator,
  getAssignments,
  getAvailableRanges,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  exportJsonl,
  getReviewEligible,
  getReviewAssignments,
  createReviewAssignment,
  deleteReviewAssignment,
  deleteImageRange,
} from "../controller/adminController.js";
import {
  uploadDataset,
  getUploadProgress,
  multerMiddleware,
} from "../controller/datasetController.js";

const adminRouter = express.Router();

// Require valid JWT and ADMIN role for all admin operations
adminRouter.use(authenticate, authorize("ADMIN"));

adminRouter.get("/overview", getOverview);
adminRouter.get("/annotators/for-review", getAnnotatorsForReview);
adminRouter.get("/annotators", getAnnotators);
adminRouter.post("/annotators", createAnnotator);
adminRouter.patch("/annotators/:id", updateAnnotator);
adminRouter.delete("/annotators/:id", deleteAnnotator);

adminRouter.get("/assignments/available-ranges", getAvailableRanges);
adminRouter.get("/assignments", getAssignments);
adminRouter.post("/assignments", createAssignment);
adminRouter.patch("/assignments/:id", updateAssignment);
adminRouter.delete("/assignments/:id", deleteAssignment);

// Peer Review endpoints
adminRouter.get("/reviews/eligible", getReviewEligible);
adminRouter.get("/reviews", getReviewAssignments);
adminRouter.post("/reviews", createReviewAssignment);
adminRouter.delete("/reviews/:id", deleteReviewAssignment);

adminRouter.delete("/images/delete-range", deleteImageRange);
adminRouter.get("/export-jsonl", exportJsonl);

// Dataset upload routes
adminRouter.post("/upload-dataset", multerMiddleware, uploadDataset);
adminRouter.get("/upload-dataset/progress/:sessionId", getUploadProgress);

export default adminRouter;
