import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import {
  getOverview,
  getAnnotators,
  createAnnotator,
  updateAnnotator,
  getAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  exportJsonl,
} from "../controller/adminController.js";

const adminRouter = express.Router();

// Require valid JWT and ADMIN role for all admin operations
adminRouter.use(authenticate, authorize("ADMIN"));

adminRouter.get("/overview", getOverview);
adminRouter.get("/annotators", getAnnotators);
adminRouter.post("/annotators", createAnnotator);
adminRouter.patch("/annotators/:id", updateAnnotator);

adminRouter.get("/assignments", getAssignments);
adminRouter.post("/assignments", createAssignment);
adminRouter.patch("/assignments/:id", updateAssignment);
adminRouter.delete("/assignments/:id", deleteAssignment);

adminRouter.get("/export-jsonl", exportJsonl);

export default adminRouter;
