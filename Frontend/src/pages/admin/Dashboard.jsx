import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend
} from "recharts";
import {
  LayoutDashboard, Users, Layers, BarChart3, Download, LogOut, Bell,
  Plus, Search, Filter, AlertTriangle, CheckCircle2, X, Edit3, Trash2,
  Shield, ExternalLink, ArrowRight, UserCheck, UserX,
  FileText, Database, Check, Clock, Sun, Moon, Sparkles, Loader2, Upload, FileCheck, SearchCheck
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  getAvailableRanges,
  getOverview,
  getAnnotators,
  createAnnotator,
  updateAnnotator,
  deleteAnnotator,
  getAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getReviewAssignments,
  getReviewEligible,
  createReviewAssignment,
  deleteReviewAssignment,
  exportJsonl,
} from "../../services/adminService.js";
import { socket } from "../../socket.js";
import { useTheme } from "../../context/ThemeContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useTranslation } from "react-i18next";
import LanguageToggle from "../../components/LanguageToggle.jsx";
import DatasetUploadTab from "./components/tabs/DatasetUploadTab.jsx";
import ReviewTab from "./components/tabs/ReviewTab.jsx";

const DEFAULT_TOTAL_IMAGES = 6000;


function Avatar({ name, size = 32 }) {
  const initials = (name || "U")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="nd-avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.38)),
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function Skeleton({ width, height = "1em", className = "", style = {} }) {
  return (
    <span
      className={`nd-skeleton ${className}`}
      style={{
        width: width !== undefined ? width : "100%",
        height,
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user: currentUser, logoutUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "annotators" | "assignments" | "statistics" | "dataset" | "review"
  const [selectedReviewAnnotatorId, setSelectedReviewAnnotatorId] = useState("");

  // Data State - Connected to Database
  const [annotators, setAnnotators] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [overviewStats, setOverviewStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | IN_PROGRESS | COMPLETED | NOT_STARTED | LOW_PROGRESS

  // Modals
  const [isCreateAnnotatorOpen, setIsCreateAnnotatorOpen] = useState(false);
  const [isEditAnnotatorOpen, setIsEditAnnotatorOpen] = useState(false);
  const [selectedAnnotator, setSelectedAnnotator] = useState(null);
  const [isAssignRangeOpen, setIsAssignRangeOpen] = useState(false);
  const [isExportJsonlOpen, setIsExportJsonlOpen] = useState(false);
  const [isExportingJsonl, setIsExportingJsonl] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] = useState(null);
  const [isDeletingAssignment, setIsDeletingAssignment] = useState(false);
  const [isDeleteAnnotatorOpen, setIsDeleteAnnotatorOpen] = useState(false);
  const [annotatorToDelete, setAnnotatorToDelete] = useState(null);
  const [isDeletingAnnotator, setIsDeletingAnnotator] = useState(false);

  // Peer Review States
  const [reviewAssignments, setReviewAssignments] = useState([]);
  const [eligibleBatches, setEligibleBatches] = useState([]);
  const [isAssignReviewOpen, setIsAssignReviewOpen] = useState(false);
  const [isDeleteReviewOpen, setIsDeleteReviewOpen] = useState(false);
  const [reviewToDelete, setReviewToDelete] = useState(null);
  const [isDeletingReview, setIsDeletingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    annotatorId: "",
    reviewerId: "",
    startIndex: "",
    endIndex: "",
  });

  // Forms
  const [newAnnotatorForm, setNewAnnotatorForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    notes: "",
    isActive: true,
  });

  const [availableRangeData, setAvailableRangeData] = useState(null);
  const [isLoadingAvailableRanges, setIsLoadingAvailableRanges] = useState(false);
  const [assignFormError, setAssignFormError] = useState(null);
  const [assignForm, setAssignForm] = useState({
    assignmentId: null,
    assigneeId: "",
    startIndex: "",
    endIndex: "",
    confirmOverlap: false,
  });

  const [exportSettings, setExportSettings] = useState({
    scope: "COMPLETED",
    annotatorId: "ALL",
    deduplicate: true,
  });

  // Fetch real data from backend API (with cache-busting to prevent stale 304 responses)
  const fetchAvailableRanges = async () => {
    try {
      setIsLoadingAvailableRanges(true);
      const data = await getAvailableRanges();
      if (data) {
        setAvailableRangeData(data);
      }
    } catch (err) {
      console.warn("Failed to fetch available ranges:", err);
    } finally {
      setIsLoadingAvailableRanges(false);
    }
  };

  const fetchBackendData = async ({ silent = false } = {}) => {
    // Only show loading skeletons on the very first mount before any data exists
    if (!silent && !overviewStats) setLoading(true);
    try {
      const ts = Date.now();
      const [overviewData, annotatorsData, assignmentsData, reviewsData, eligibleData] = await Promise.all([
        getOverview(ts).catch((err) => {
          console.error("Failed to fetch /admin/overview:", err);
          return null;
        }),
        getAnnotators(ts).catch((err) => {
          console.error("Failed to fetch /admin/annotators:", err);
          return null;
        }),
        getAssignments(ts).catch((err) => {
          console.error("Failed to fetch /admin/assignments:", err);
          return null;
        }),
        getReviewAssignments(ts).catch((err) => {
          console.error("Failed to fetch /admin/reviews:", err);
          return null;
        }),
        getReviewEligible(ts).catch((err) => {
          console.error("Failed to fetch /admin/reviews/eligible:", err);
          return null;
        }),
      ]);

      if (overviewData) {
        setOverviewStats(overviewData);
      }
      if (annotatorsData?.annotators) {
        setAnnotators(annotatorsData.annotators);
      }
      if (assignmentsData?.assignments) {
        setAssignments(assignmentsData.assignments);
      }
      if (reviewsData?.reviewAssignments) {
        setReviewAssignments(reviewsData.reviewAssignments);
      }
      if (eligibleData?.eligibleBatches) {
        setEligibleBatches(eligibleData.eligibleBatches);
      }
    } catch (err) {
      console.error("Error fetching live database data:", err);
      if (!silent) {
        toast.error("Could not fetch latest data from database.");
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchBackendData();

    const handleAnnotationSaved = (data) => {
      console.log("[Socket.IO] annotation_saved event received:", data);

      // Immediately apply fresh stats from WebSocket payload (0ms lag!)
      // No need to query database again over HTTP — the payload already contains latest overview and annotators!
      if (data?.overview) {
        setOverviewStats(data.overview);
      }
      if (Array.isArray(data?.annotators) && data.annotators.length > 0) {
        setAnnotators(data.annotators);
      }
    };

    const handleReviewDecisionSaved = (data) => {
      if (data?.overview) {
        setOverviewStats(data.overview);
      }
      fetchBackendData({ silent: true });
    };

    const handleOverviewUpdated = (data) => {
      if (data) {
        setOverviewStats(data);
      }
    };

    const handleSilentSync = () => {
      fetchBackendData({ silent: true });
    };

    socket.on("annotation_saved", handleAnnotationSaved);
    socket.on("assignment_created", handleSilentSync);
    socket.on("assignment_deleted", handleSilentSync);
    socket.on("assignment_updated", handleSilentSync);
    socket.on("review_assignment_created", handleSilentSync);
    socket.on("review_assignment_deleted", handleSilentSync);
    socket.on("review_decision_saved", handleReviewDecisionSaved);
    socket.on("admin_overview_updated", handleOverviewUpdated);

    return () => {
      socket.off("annotation_saved", handleAnnotationSaved);
      socket.off("assignment_created", handleSilentSync);
      socket.off("assignment_deleted", handleSilentSync);
      socket.off("assignment_updated", handleSilentSync);
      socket.off("review_assignment_created", handleSilentSync);
      socket.off("review_assignment_deleted", handleSilentSync);
      socket.off("review_decision_saved", handleReviewDecisionSaved);
      socket.off("admin_overview_updated", handleOverviewUpdated);
    };
  }, []);

  // Dynamic calculations derived from database records
  const totalDatasetImages = overviewStats?.totalImages || DEFAULT_TOTAL_IMAGES;
  const minDatasetImageId = overviewStats?.minImageId ?? availableRangeData?.minId ?? 1;
  const maxDatasetImageId = overviewStats?.maxImageId ?? availableRangeData?.maxId ?? (overviewStats?.totalImages || DEFAULT_TOTAL_IMAGES);

  const totalCompletedImages = useMemo(() => {
    return overviewStats?.completedImages ?? annotators.reduce((sum, a) => sum + (a.completedCount || 0), 0);
  }, [overviewStats, annotators]);

  const uniqueCompletedImages = useMemo(() => {
    return overviewStats?.completedImages ?? Math.min(totalDatasetImages, totalCompletedImages);
  }, [overviewStats, totalDatasetImages, totalCompletedImages]);

  const pendingImages = useMemo(() => {
    return overviewStats?.pendingImages ?? Math.max(0, totalDatasetImages - uniqueCompletedImages);
  }, [overviewStats, totalDatasetImages, uniqueCompletedImages]);

  const activeAnnotatorsCount = useMemo(() => {
    return overviewStats?.activeAnnotators ?? annotators.filter((a) => a.isActive).length;
  }, [overviewStats, annotators]);

  const reviewedImages = useMemo(() => {
    return overviewStats?.reviewedImages ?? 0;
  }, [overviewStats]);

  const reviewedProgressPercentage = useMemo(() => {
    if (overviewStats?.reviewedProgress !== undefined) {
      return overviewStats.reviewedProgress;
    }
    return uniqueCompletedImages > 0
      ? Number(((reviewedImages / uniqueCompletedImages) * 100).toFixed(1))
      : 0;
  }, [overviewStats, reviewedImages, uniqueCompletedImages]);

  const overallProgressPercentage = useMemo(() => {
    return overviewStats?.overallProgress ?? (totalDatasetImages > 0 ? Number(((uniqueCompletedImages / totalDatasetImages) * 100).toFixed(1)) : 0);
  }, [overviewStats, uniqueCompletedImages, totalDatasetImages]);

  const totalAssignedImages = useMemo(() => {
    return assignments.reduce((acc, curr) => {
      const s = parseInt(curr.startIndex, 10);
      const e = parseInt(curr.endIndex, 10);
      return !isNaN(s) && !isNaN(e) && e >= s ? acc + (e - s + 1) : acc;
    }, 0);
  }, [assignments]);

  const unassignedImagesCount = Math.max(0, totalDatasetImages - totalAssignedImages);
  const allocationPercent = totalDatasetImages > 0 ? Math.min(100, Math.round((totalAssignedImages / totalDatasetImages) * 100)) : 0;

  // Range preview for assign modal
  const assignRangeCount = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (!isNaN(s) && !isNaN(e) && e >= s && s >= minDatasetImageId && e <= maxDatasetImageId) {
      return e - s + 1;
    }
    return 0;
  }, [assignForm.startIndex, assignForm.endIndex, minDatasetImageId, maxDatasetImageId]);

  // Check if requested range falls in a deleted gap, partial gap, or outside dataset bounds
  const nonExistentRangeInfo = useMemo(() => {
    // If backend returned an explicit validation error, show it directly in the modal box
    if (assignFormError) {
      return {
        isInvalid: true,
        message: assignFormError.message,
        suggestions: assignFormError.suggestions || []
      };
    }

    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (isNaN(s) || isNaN(e) || s < 1 || s > e) return null;
    if (!availableRangeData) return null;

    const { minId, maxId, ranges } = availableRangeData;
    if (minId === null || maxId === null) {
      return { isInvalid: true, message: "No images exist in dataset.", suggestions: [] };
    }

    // Completely before earliest existing image (e.g. 1-100 deleted, min is 101)
    if (e < minId) {
      return {
        isInvalid: true,
        message: `Images #${s}–#${e} do not exist (earliest available image starts at #${minId}).`,
        suggestions: ranges.slice(0, 3)
      };
    }

    // Completely after latest existing image
    if (s > maxId) {
      return {
        isInvalid: true,
        message: `Images #${s}–#${e} do not exist (latest dataset image ends at #${maxId}).`,
        suggestions: ranges.slice(0, 3)
      };
    }

    // Check if range [s, e] matches or extends beyond any continuous unassigned segment
    // E.g. 5999-6030: segment only goes up to 6000, 6001-6030 do not exist!
    const containingRange = ranges.find(r => s >= r.start && s <= r.end);
    if (containingRange && e > containingRange.end) {
      return {
        isInvalid: true,
        message: `Range extends into missing/deleted image IDs. Continuous available range ends at #${containingRange.end}.`,
        suggestions: [
          { start: s, end: containingRange.end, count: containingRange.end - s + 1 },
          ...ranges.filter(r => r !== containingRange).slice(0, 2)
        ]
      };
    }

    const hasOverlapWithAnyAvailable = ranges.some(r => s <= r.end && e >= r.start);
    const hasOverlapWithAnyAssigned = assignments.some(a => s <= a.endIndex && e >= a.startIndex);
    if (!hasOverlapWithAnyAvailable && !hasOverlapWithAnyAssigned) {
      return {
        isInvalid: true,
        message: `No images exist in range #${s}–#${e} (they may have been deleted).`,
        suggestions: ranges.slice(0, 3)
      };
    }

    return null;
  }, [assignForm.startIndex, assignForm.endIndex, availableRangeData, assignments, assignFormError]);

  // Overlap detection (excluding current assignment if editing)
  const detectedOverlaps = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (isNaN(s) || isNaN(e) || s < minDatasetImageId || e > maxDatasetImageId || s > e) {
      return [];
    }

    return assignments.filter((asg) => {
      if (assignForm.assignmentId && asg.id === assignForm.assignmentId) {
        return false;
      }
      return s <= asg.endIndex && e >= asg.startIndex;
    });
  }, [assignForm.startIndex, assignForm.endIndex, assignForm.assignmentId, assignments, minDatasetImageId, maxDatasetImageId]);

  // Review Range Batch count and Duplicate Review Index overlap detection
  const reviewRangeCount = useMemo(() => {
    const s = parseInt(reviewForm.startIndex, 10);
    const e = parseInt(reviewForm.endIndex, 10);
    if (!isNaN(s) && !isNaN(e) && e >= s && s >= 1) {
      return e - s + 1;
    }
    return 0;
  }, [reviewForm.startIndex, reviewForm.endIndex]);

  const detectedReviewOverlaps = useMemo(() => {
    const s = parseInt(reviewForm.startIndex, 10);
    const e = parseInt(reviewForm.endIndex, 10);
    if (isNaN(s) || isNaN(e) || s < 1 || s > e) {
      return [];
    }
    return reviewAssignments.filter((r) => s <= r.endIndex && e >= r.startIndex);
  }, [reviewForm.startIndex, reviewForm.endIndex, reviewAssignments]);

  // Filtered Annotators list
  const filteredAnnotators = useMemo(() => {
    return annotators.filter((a) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        a.name?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.username?.toLowerCase().includes(q) ||
        a.assignedRange?.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (statusFilter === "ALL") return true;
      if (statusFilter === "IN_PROGRESS") return a.status === "IN_PROGRESS";
      if (statusFilter === "COMPLETED") return a.status === "COMPLETED";
      if (statusFilter === "NOT_STARTED") return a.status === "NOT_STARTED";
      if (statusFilter === "LOW_PROGRESS") return a.progress < 50 && a.assignedCount > 0;
      if (statusFilter === "INACTIVE") return !a.isActive;
      return true;
    });
  }, [annotators, searchQuery, statusFilter]);

  // Chart data for comparing annotators
  const chartData = useMemo(() => {
    return annotators.map((a) => ({
      name: (a.name || a.username || "User").split(" ")[0],
      Completed: a.completedCount || 0,
      Remaining: a.remainingCount || 0,
      Total: a.assignedCount || 0,
    }));
  }, [annotators]);

  // Dynamic key to force Recharts to redraw bars in real time when WebSocket pushes new counts
  const chartKey = useMemo(() => {
    return `chart-${annotators.map((a) => `${a.id || a.username}:${a.completedCount || 0}`).join("-")}`;
  }, [annotators]);

  // Handle Logout
  const handleLogout = async () => {
    try {
      toast.dismiss();
      await logoutUser();
      toast.success("Logged out successfully");
      navigate("/login", { replace: true });
    } catch {
      navigate("/login", { replace: true });
    }
  };

  // Create Annotator
  const handleCreateAnnotator = async (e) => {
    e.preventDefault();
    if (!newAnnotatorForm.firstName || !newAnnotatorForm.email || !newAnnotatorForm.username || !newAnnotatorForm.password) {
      toast.error("Please fill in all required fields.");
      return;
    }
    if (newAnnotatorForm.password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    try {
      await createAnnotator(newAnnotatorForm);
      toast.success(`Annotator "${newAnnotatorForm.firstName}" created successfully!`);
      setIsCreateAnnotatorOpen(false);
      setNewAnnotatorForm({
        firstName: "",
        lastName: "",
        username: "",
        email: "",
        password: "",
        notes: "",
        isActive: true,
      });
      await fetchBackendData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create annotator.");
    }
  };

  // Toggle Annotator Status
  const handleToggleAnnotatorStatus = async (annotator) => {
    const updatedStatus = !annotator.isActive;
    try {
      await updateAnnotator(annotator.id, { isActive: updatedStatus });
      toast.success(
        `Annotator "${annotator.name}" ${updatedStatus ? "activated" : "deactivated"}.`
      );
      await fetchBackendData();
    } catch {
      toast.error("Could not update annotator status.");
    }
  };

  // Edit Annotator
  const handleEditAnnotator = async (e) => {
    e.preventDefault();
    if (!selectedAnnotator) return;

    if (selectedAnnotator.newPassword && selectedAnnotator.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long.");
      return;
    }

    try {
      const payload = {
        firstName: selectedAnnotator.name.split(" ")[0],
        lastName: selectedAnnotator.name.split(" ").slice(1).join(" "),
        email: selectedAnnotator.email,
        isActive: selectedAnnotator.isActive,
      };

      if (selectedAnnotator.newPassword && selectedAnnotator.newPassword.trim().length > 0) {
        payload.password = selectedAnnotator.newPassword.trim();
      }

      await updateAnnotator(selectedAnnotator.id, payload);
      toast.success("Annotator details updated successfully.");
      setIsEditAnnotatorOpen(false);
      await fetchBackendData();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to update annotator.";
      toast.error(msg);
    }
  };

  // Delete Empty Annotator (0 assignments & 0 annotations)
  const handleDeleteAnnotator = async () => {
    if (!annotatorToDelete || isDeletingAnnotator) return;
    try {
      setIsDeletingAnnotator(true);
      await deleteAnnotator(annotatorToDelete.id);
      toast.success(`Annotator "${annotatorToDelete.name}" deleted successfully.`);
      setIsDeleteAnnotatorOpen(false);
      setAnnotatorToDelete(null);
      await fetchBackendData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete annotator.");
    } finally {
      setIsDeletingAnnotator(false);
    }
  };

  // Assign / Edit Range Handler
  const handleAssignRange = async (e) => {
    e.preventDefault();
    const s = parseInt(assignForm.startIndex, 10);
    const eIdx = parseInt(assignForm.endIndex, 10);

    if (isNaN(s) || isNaN(eIdx)) {
      setAssignFormError({ message: "Please enter valid numeric image indices.", suggestions: [] });
      return;
    }
    if (s < minDatasetImageId) {
      setAssignFormError({ message: `Starting index must be at least ${minDatasetImageId}.`, suggestions: [] });
      return;
    }
    if (eIdx > maxDatasetImageId) {
      setAssignFormError({ message: `Ending index cannot exceed dataset maximum image ID (${maxDatasetImageId}).`, suggestions: [] });
      return;
    }
    if (s > eIdx) {
      setAssignFormError({ message: "Starting index must be less than or equal to ending index.", suggestions: [] });
      return;
    }
    if (!assignForm.assigneeId) {
      setAssignFormError({ message: "Please select an annotator.", suggestions: [] });
      return;
    }

    if (detectedOverlaps.length > 0) {
      const conflictMsg = detectedOverlaps
        .map((ov) => `Images ${ov.startIndex}–${ov.endIndex} (${ov.assigneeName})`)
        .join(", ");
      setAssignFormError({ message: `Indices already assigned to another annotator: ${conflictMsg}. Cannot overlap.`, suggestions: [] });
      return;
    }

    const targetAnnotator = annotators.find((a) => a.id === assignForm.assigneeId);
    const count = eIdx - s + 1;

    try {
      if (assignForm.assignmentId) {
        // Edit existing assignment
        await updateAssignment(assignForm.assignmentId, {
          assigneeId: assignForm.assigneeId,
          startIndex: s,
          endIndex: eIdx,
        });
        toast.success(
          `Updated range for ${targetAnnotator?.name || "annotator"} to images ${s}–${eIdx} (${count.toLocaleString()} images)!`
        );
      } else {
        // Create new assignment
        await createAssignment({
          assigneeId: assignForm.assigneeId,
          startIndex: s,
          endIndex: eIdx,
        });
        toast.success(
          `Assigned images ${s}–${eIdx} (${count.toLocaleString()} images) to ${targetAnnotator?.name || "annotator"}!`
        );
      }

      setIsAssignRangeOpen(false);
      setAssignForm({ assignmentId: null, assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
      setAssignFormError(null);
      await fetchBackendData();
    } catch (err) {
      const respData = err.response?.data;
      if (respData?.message) {
        setAssignFormError({
          message: respData.message,
          suggestions: respData.suggestions || []
        });
      } else {
        setAssignFormError({
          message: "Failed to save assignment.",
          suggestions: []
        });
      }
    }
  };

  // Delete Assignment
  const handleDeleteAssignment = async () => {
    if (!assignmentToDelete || isDeletingAssignment) return;
    try {
      setIsDeletingAssignment(true);
      await deleteAssignment(assignmentToDelete.id);
      toast.success(`Assignment for images ${assignmentToDelete.startIndex}–${assignmentToDelete.endIndex} removed.`);
      setIsDeleteConfirmOpen(false);
      setAssignmentToDelete(null);
      await fetchBackendData();
    } catch {
      toast.error("Failed to delete assignment.");
    } finally {
      setIsDeletingAssignment(false);
    }
  };

  // Peer Review Assignment Handler
  const handleAssignReview = async (e) => {
    e.preventDefault();
    const s = parseInt(reviewForm.startIndex, 10);
    const eIdx = parseInt(reviewForm.endIndex, 10);

    if (isNaN(s) || isNaN(eIdx)) {
      toast.error("Please enter valid numeric image indices.");
      return;
    }
    if (s < 1) {
      toast.error("Starting index must be at least 1.");
      return;
    }
    if (s > eIdx) {
      toast.error("Starting index must be less than or equal to ending index.");
      return;
    }
    if (!reviewForm.annotatorId) {
      toast.error("Please select a target annotator whose work to review.");
      return;
    }
    if (!reviewForm.reviewerId) {
      toast.error("Please select an assigned reviewer.");
      return;
    }
    if (reviewForm.annotatorId === reviewForm.reviewerId) {
      toast.error("Self-review is strictly forbidden. Please select a different annotator as the reviewer.");
      return;
    }

    try {
      await createReviewAssignment({
        annotatorId: reviewForm.annotatorId,
        reviewerId: reviewForm.reviewerId,
        startIndex: s,
        endIndex: eIdx,
      });

      toast.success("Peer review range assigned successfully!");
      setIsAssignReviewOpen(false);
      setReviewForm({ annotatorId: "", reviewerId: "", startIndex: "", endIndex: "" });
      await fetchBackendData();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to create review assignment.";
      toast.error(msg);
    }
  };

  // Delete Peer Review Assignment
  const handleDeleteReview = async () => {
    if (!reviewToDelete || isDeletingReview) return;
    try {
      setIsDeletingReview(true);
      await deleteReviewAssignment(reviewToDelete.id);
      toast.success("Review assignment removed successfully.");
      setIsDeleteReviewOpen(false);
      setReviewToDelete(null);
      await fetchBackendData();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to remove review assignment.";
      toast.error(msg);
    } finally {
      setIsDeletingReview(false);
    }
  };

  // Export JSONL File Download from Database
  const handleExportJSONL = async () => {
    if (isExportingJsonl) return;
    setIsExportingJsonl(true);
    try {
      const rawBlob = await exportJsonl({
        status: exportSettings.scope,
        annotatorId: exportSettings.annotatorId,
        deduplicate: exportSettings.deduplicate,
      });

      const blob = new Blob([rawBlob], { type: "application/x-jsonlines;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const timestamp = new Date().toISOString().slice(0, 10);
      const filePrefix =
        exportSettings.scope === "APPROVED"
          ? "khmer_ocr_reviewer_approved"
          : exportSettings.scope === "COMPLETED"
          ? "khmer_ocr_annotator_saved"
          : "khmer_ocr_all";
      link.href = url;
      link.setAttribute("download", `${filePrefix}_${timestamp}.jsonl`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const successMsg =
        exportSettings.scope === "APPROVED"
          ? "Reviewer-approved JSONL exported successfully!"
          : exportSettings.scope === "COMPLETED"
          ? "Annotator-saved JSONL exported successfully!"
          : "All dataset JSONL exported successfully!";
      toast.success(successMsg);
      setIsExportJsonlOpen(false);
    } catch (err) {
      console.error("Export error:", err);
      toast.error(err.response?.data?.message || "Failed to download JSONL export.");
    } finally {
      setIsExportingJsonl(false);
    }
  };

  return (
    <div className={`nd-root ${isDark ? "dark-theme" : "light-theme"}`}>
      <style>{dualThemeStyles}</style>

      {/* Main Full-Viewport Shell */}
      <div className="nd-shell">
        {/* Left Sidebar */}
        <aside className="nd-sidebar">
          <div className="nd-brand">
            <div>
              <span className="nd-brand-title">Khmer OCR</span>
              <span className="nd-brand-sub">LLM Pre-training</span>
            </div>
          </div>

          <nav className="nd-nav-list" aria-label="Main Administration">
            <button
              className={`nd-nav-btn ${activeTab === "overview" ? "is-active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              <LayoutDashboard size={18} strokeWidth={2.2} />
              <span>{t('dashboard.overview')}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "annotators" ? "is-active" : ""}`}
              onClick={() => setActiveTab("annotators")}
            >
              <Users size={18} strokeWidth={2.2} />
              <span>{t('dashboard.annotators')}</span>
              <span className="nd-badge-count">{annotators.length}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "assignments" ? "is-active" : ""}`}
              onClick={() => setActiveTab("assignments")}
            >
              <Layers size={18} strokeWidth={2.2} />
              <span>{t('dashboard.imageRanges')}</span>
              <span className="nd-badge-count">{assignments.length}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "statistics" ? "is-active" : ""}`}
              onClick={() => setActiveTab("statistics")}
            >
              <BarChart3 size={18} strokeWidth={2.2} />
              <span>{t('dashboard.statistics')}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "dataset" ? "is-active" : ""}`}
              onClick={() => setActiveTab("dataset")}
            >
              <Upload size={18} strokeWidth={2.2} />
              <span>{t('dashboard.uploadDataset')}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "review" ? "is-active" : ""}`}
              onClick={() => {
                setSelectedReviewAnnotatorId("");
                setActiveTab("review");
              }}
              title={t('dashboard.reviewWork', 'Review Work')}
            >
              <SearchCheck size={18} strokeWidth={2.2} />
              <span>{t('dashboard.reviewWork', 'Review Work')}</span>
            </button>
          </nav>
          <div className="nd-sidebar-quick">
            <div className="nd-quick-card">
              <div className="nd-quick-header">
                <Database size={15} className="nd-quick-icon" />
                <span>{t('dashboard.datasetStatus')}</span>
              </div>
              <div className="nd-quick-body">
                {loading ? (
                  <div className="flex flex-col gap-2 py-1">
                    <Skeleton height="18px" width="70%" />
                    <Skeleton height="6px" width="100%" />
                    <Skeleton height="12px" width="50%" />
                  </div>
                ) : (
                  <>
                    <div className="nd-quick-stat">
                      <strong>{uniqueCompletedImages.toLocaleString()}</strong>
                      <span className="nd-quick-sub">/ {totalDatasetImages.toLocaleString()} {t('dashboard.images')}</span>
                    </div>
                    <div className="nd-progress-track">
                      <div className="nd-progress-fill" style={{ width: `${overallProgressPercentage}%` }} />
                    </div>
                    <span className="nd-quick-pct">{overallProgressPercentage}% {t('dashboard.groundTruth')}</span>
                  </>
                )}
              </div>
              <button className="nd-btn-export-quick" onClick={() => setIsExportJsonlOpen(true)}>
                <Download size={13} />
                {t('dashboard.exportJsonl')}
              </button>
            </div>
          </div>

          <div className="nd-sidebar-footer">
            <div className="nd-admin-profile">
              <Avatar name={`${currentUser.firstName} ${currentUser.lastName}`} size={38} />
              <div className="nd-admin-info">
                <strong>{currentUser.firstName} {currentUser.lastName}</strong>
                <small className="nd-role-tag">{t('dashboard.systemAdmin')}</small>
              </div>
            </div>

            <div className="nd-footer-actions">
              <button
                className="nd-theme-switch-btn"
                onClick={toggleTheme}
                title={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
              >
                {isDark ? <Sun size={15} /> : <Moon size={15} />}
                <span>{isDark ? t('common.lightMode') : t('common.darkMode')}</span>
              </button>

              <button className="nd-nav-btn nd-logout-btn" onClick={handleLogout}>
                <LogOut size={16} strokeWidth={2} />
                <span>{t('common.signOut')}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="nd-content-area">
          {/* Top Header */}
          <header className="nd-topbar">
            <div>
              <div className="nd-breadcrumbs">
                <span>{t('dashboard.ocrManagement')}</span>
                <span className="nd-crumb-sep">/</span>
                <span className="nd-crumb-active">
                  {activeTab === "overview" && t('dashboard.overview')}
                  {activeTab === "annotators" && t('dashboard.annotators')}
                  {activeTab === "assignments" && t('dashboard.imageRanges')}
                  {activeTab === "statistics" && t('dashboard.statistics')}
                  {activeTab === "dataset" && t('dashboard.uploadDataset')}
                  {activeTab === "review" && t('dashboard.reviewWork', 'Review Work')}
                </span>
              </div>
              <h1 className="nd-page-title">
                {activeTab === "overview" && t('dashboard.overviewTitle')}
                {activeTab === "annotators" && t('dashboard.annotatorsTitle')}
                {activeTab === "assignments" && t('dashboard.assignmentsTitle')}
                {activeTab === "statistics" && t('dashboard.statisticsTitle')}
                {activeTab === "dataset" && t('dashboard.uploadDatasetTitle')}
                {activeTab === "review" && t('dashboard.reviewWorkTitle', 'Review Annotator Submissions')}
              </h1>
            </div>

            <div className="nd-topbar-actions">
              <LanguageToggle />

              <button
                className="nd-btn-primary"
                onClick={() => { fetchAvailableRanges(); setIsAssignRangeOpen(true); }}
              >
                <Layers size={15} />
                <span>{t('dashboard.assignRange')}</span>
              </button>

              <button
                className="nd-btn-accent"
                onClick={() => setIsCreateAnnotatorOpen(true)}
              >
                <Plus size={15} />
                <span>{t('dashboard.newAnnotator')}</span>
              </button>

              <button
                className="nd-btn-jsonl"
                onClick={() => setIsExportJsonlOpen(true)}
              >
                <Download size={15} />
                <span>{t('dashboard.exportJsonl')}</span>
              </button>
            </div>
          </header>

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="nd-tab-pane">
              {/* Overall Progress Banner (Clean Editorial Redesign) */}
              <section className="nd-card nd-progress-banner" aria-label="Dataset completion tracker">
                <div className="nd-banner-head">
                  <div className="nd-banner-title-col">
                    <span className="nd-banner-kicker">LLM Training Corpus</span>
                    <h2 className="nd-banner-heading">Dataset Preparation Progress</h2>
                    <p className="nd-banner-description">
                      {loading ? (
                        <Skeleton width="320px" height="14px" />
                      ) : (
                        `${uniqueCompletedImages.toLocaleString()} of ${totalDatasetImages.toLocaleString()} printed Khmer images fully annotated and verified.`
                      )}
                    </p>
                  </div>

                  <div className="nd-banner-metric">
                    {loading ? (
                      <div className="flex flex-col items-end gap-1">
                        <Skeleton width="70px" height="28px" />
                        <Skeleton width="100px" height="12px" />
                      </div>
                    ) : (
                      <>
                        <div className="nd-metric-val">{overallProgressPercentage}%</div>
                        <div className="nd-metric-lbl">{pendingImages.toLocaleString()} remaining</div>
                      </>
                    )}
                  </div>
                </div>

                <div className="nd-banner-track" role="progressbar" aria-valuenow={loading ? 0 : overallProgressPercentage} aria-valuemin={0} aria-valuemax={100}>
                  {loading ? (
                    <div className="nd-skeleton" style={{ width: "100%", height: "100%" }} />
                  ) : (
                    <div className="nd-banner-fill" style={{ width: `${overallProgressPercentage}%` }} />
                  )}
                </div>
              </section>

              {/* Statistic Cards */}
              <section className="nd-stats-grid" aria-label="Key metrics">
                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Total Dataset</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{totalDatasetImages.toLocaleString()}</strong>
                      <small>Standard printed Khmer images (1–{totalDatasetImages.toLocaleString()})</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Pending Work</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{pendingImages.toLocaleString()}</strong>
                      <small>Images awaiting text correction</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Completed</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{uniqueCompletedImages.toLocaleString()}</strong>
                      <small>{overallProgressPercentage}% of full training corpus</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Reviewed</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="50px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{reviewedImages.toLocaleString()}</strong>
                      <small>{reviewedProgressPercentage}% of completed work approved</small>
                    </>
                  )}
                </div>
              </section>

              {/* Annotator Progress Chart (Full-width clean view) */}
              <section className="nd-card nd-chart-card">
                <div className="nd-card-header">
                  <div>
                    <h2>Annotator Progress Comparison</h2>
                    <p className="nd-card-subtitle">Completed vs remaining images per team member</p>
                  </div>
                  <button className="nd-pill-btn" onClick={() => setActiveTab("statistics")}>
                    View Analytics
                  </button>
                </div>
                <div className="nd-chart-container">
                  {loading ? (
                    <div className="flex flex-col gap-3 p-4 h-48 justify-center">
                      <Skeleton height="28px" width="100%" />
                      <Skeleton height="40px" width="90%" />
                      <Skeleton height="32px" width="95%" />
                      <Skeleton height="20px" width="60%" />
                    </div>
                  ) : chartData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-xs nd-text-muted">
                      <Users size={28} className="mb-2 opacity-40" />
                      <span>No annotators in database yet to display comparison chart.</span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart key={chartKey} data={chartData} barGap={6} margin={{ top: 12, right: 16, left: -16, bottom: 4 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={isDark ? "#3F3F46" : "#E5E7EB"} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#6B7280" }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#6B7280" }} />
                        <Tooltip
                          contentStyle={{
                            background: isDark ? "#27272A" : "#FFFFFF",
                            borderRadius: "10px",
                            border: `1px solid ${isDark ? "#3F3F46" : "#E5E7EB"}`,
                            fontSize: "12px",
                            color: isDark ? "#F9FAFB" : "#1F2937",
                            boxShadow: "0 8px 24px rgba(0,0,0,0.12)"
                          }}
                        />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: "11px", paddingTop: "8px", color: isDark ? "#A1A1AA" : "#6B7280" }} />
                        <Bar
                          dataKey="Completed"
                          fill={isDark ? "#BEF264" : "#84CC16"}
                          radius={[4, 4, 0, 0]}
                          barSize={18}
                          isAnimationActive={true}
                          animationDuration={350}
                        />
                        <Bar
                          dataKey="Remaining"
                          fill={isDark ? "#A78BFA" : "#CBD5E1"}
                          radius={[4, 4, 0, 0]}
                          barSize={18}
                          isAnimationActive={true}
                          animationDuration={350}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>

              {/* Quick Summary Table */}
              <section className="nd-card nd-table-card">
                <div className="nd-card-header">
                  <div>
                    <h2>Annotator Performance Snapshot</h2>
                    <p className="nd-card-subtitle">Latest completion rates and progress tracking</p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      className="nd-pill-btn"
                      onClick={() => { fetchAvailableRanges(); setIsAssignRangeOpen(true); }}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                      <span>New Range</span>
                    </button>
                    <button
                      className="nd-pill-btn "
                      onClick={() => setActiveTab("annotators")}
                    >
                      <span>Manage All Annotators</span>
                      <ArrowRight size={12} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
                <div className="nd-table-wrap">
                  <table className="nd-table">
                    <thead>
                      <tr>
                        <th>Annotator</th>
                        <th className="text-center">Assigned Range</th>
                        <th className="text-center">Assigned</th>
                        <th className="text-center">Completed</th>
                        <th className="text-center">Remaining</th>
                        <th>Progress</th>
                        <th className="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        [1, 2, 3].map((idx) => (
                          <tr key={`overview-skel-${idx}`}>
                            <td>
                              <div className="nd-user-cell">
                                <Skeleton width="30px" height="30px" style={{ borderRadius: "50%" }} />
                                <div className="flex flex-col gap-1">
                                  <Skeleton width="100px" height="13px" />
                                  <Skeleton width="130px" height="11px" />
                                </div>
                              </div>
                            </td>
                            <td className="text-center"><Skeleton width="65px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="40px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="40px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="40px" height="14px" style={{ margin: "auto" }} /></td>
                            <td><Skeleton width="100%" height="8px" /></td>
                            <td className="text-center"><Skeleton width="75px" height="20px" style={{ borderRadius: "12px", margin: "auto" }} /></td>
                          </tr>
                        ))
                      ) : annotators.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 nd-text-muted">
                            No annotators in database yet. Click "New Annotator" above to add one.
                          </td>
                        </tr>
                      ) : (
                        annotators.map((a) => (
                          <tr key={a.id}>
                            <td>
                              <div className="nd-user-cell">
                                <Avatar name={a.name} size={30} />
                                <div>
                                  <strong>{a.name}</strong>
                                  <small>{a.email}</small>
                                </div>
                              </div>
                            </td>
                            <td className="text-center">
                              <span className="">{a.assignedRange}</span>
                            </td>
                            <td className="text-center font-medium">{(a.assignedCount || 0).toLocaleString()}</td>
                            <td className="text-center nd-text-highlight font-semibold">{(a.completedCount || 0).toLocaleString()}</td>
                            <td className="text-center nd-text-muted">{(a.remainingCount || 0).toLocaleString()}</td>
                            <td>
                              <div className="nd-tbl-progress">
                                <div className="nd-tbl-track">
                                  <div className="nd-tbl-fill" style={{ width: `${a.progress || 0}%` }} />
                                </div>
                                <span className="nd-tbl-pct">{a.progress || 0}%</span>
                              </div>
                            </td>
                            <td className="text-center">
                              <span className={`nd-status-badge is-${(a.status || "NOT_STARTED").toLowerCase()}`}>
                                {a.status === "COMPLETED" && "Completed"}
                                {a.status === "IN_PROGRESS" && "In Progress"}
                                {(!a.status || a.status === "NOT_STARTED") && "Not Started"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: ANNOTATOR MANAGEMENT */}
          {activeTab === "annotators" && (
            <div className="nd-tab-pane">
              <div className="nd-card nd-filter-bar">
                <div className="nd-search-box">
                  <Search size={15} className="nd-search-icon" />
                  <input
                    type="text"
                    placeholder="Search annotator by name, email, or range..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button className="nd-clear-search" onClick={() => setSearchQuery("")}>
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="nd-filter-group">
                  <span className="nd-filter-label">Status:</span>
                  {["ALL", "IN_PROGRESS", "COMPLETED", "NOT_STARTED", "LOW_PROGRESS"].map((st) => (
                    <button
                      key={st}
                      className={`nd-filter-chip ${statusFilter === st ? "is-active" : ""}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st === "ALL" && "All"}
                      {st === "IN_PROGRESS" && "In Progress"}
                      {st === "COMPLETED" && "Completed"}
                      {st === "NOT_STARTED" && "Not Started"}
                      {st === "LOW_PROGRESS" && "< 50%"}
                    </button>
                  ))}
                </div>

                <button
                  className="nd-btn-primary ml-auto"
                  onClick={() => setIsCreateAnnotatorOpen(true)}
                >
                  <Plus size={15} />
                  <span>Create Annotator</span>
                </button>
              </div>

              {/* Full Annotator Table */}
              <section className="nd-card nd-table-card">
                <div className="nd-card-header">
                  <div>
                    <h2>Annotator Roster ({filteredAnnotators.length})</h2>
                    <p className="nd-card-subtitle">Manage accounts, monitor volume, and assign image batches</p>
                  </div>
                </div>

                <div className="nd-table-wrap">
                  <table className="nd-table">
                    <thead>
                      <tr>
                        <th>Annotator</th>
                        <th>Email / Username</th>
                        <th className="text-center">Assigned Range</th>
                        <th className="text-center">Assigned</th>
                        <th className="text-center">Completed</th>
                        <th className="text-center">Remaining</th>
                        <th>Progress</th>
                        <th className="text-center">Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        [1, 2, 3, 4].map((idx) => (
                          <tr key={`ann-skel-${idx}`}>
                            <td>
                              <div className="nd-user-cell">
                                <Skeleton width="32px" height="32px" style={{ borderRadius: "50%" }} />
                                <div className="flex flex-col gap-1">
                                  <Skeleton width="110px" height="14px" />
                                  <Skeleton width="70px" height="11px" />
                                </div>
                              </div>
                            </td>
                            <td><Skeleton width="140px" height="13px" /></td>
                            <td className="text-center"><Skeleton width="65px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="45px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="45px" height="14px" style={{ margin: "auto" }} /></td>
                            <td className="text-center"><Skeleton width="45px" height="14px" style={{ margin: "auto" }} /></td>
                            <td><Skeleton width="100%" height="8px" /></td>
                            <td className="text-center"><Skeleton width="75px" height="20px" style={{ borderRadius: "12px", margin: "auto" }} /></td>
                            <td className="text-right"><Skeleton width="50px" height="24px" style={{ borderRadius: "6px", marginLeft: "auto" }} /></td>
                          </tr>
                        ))
                      ) : filteredAnnotators.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="text-center py-8 nd-text-muted">
                            No annotators match your search or filter.
                          </td>
                        </tr>
                      ) : (
                        filteredAnnotators.map((ann) => (
                          <tr key={ann.id}>
                            <td>
                              <div className="nd-user-cell">
                                <Avatar name={ann.name} size={32} />
                                <div>
                                  <strong className="block">{ann.name}</strong>
                                  <small className="nd-text-muted">@{ann.username}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="text-xs nd-text-muted">{ann.email}</span>
                            </td>
                            <td className="text-center">
                              <span className="nd-range-tag">{ann.assignedRange}</span>
                            </td>
                            <td className="text-center font-medium">{ann.assignedCount.toLocaleString()}</td>
                            <td className="text-center nd-text-highlight font-semibold">{ann.completedCount.toLocaleString()}</td>
                            <td className="text-center nd-text-muted">{ann.remainingCount.toLocaleString()}</td>
                            <td>
                              <div className="nd-tbl-progress">
                                <div className="nd-tbl-track">
                                  <div className="nd-tbl-fill" style={{ width: `${ann.progress}%` }} />
                                </div>
                                <span className="nd-tbl-pct">{ann.progress}%</span>
                              </div>
                            </td>
                            <td className="text-center">
                              <span className={`nd-status-badge is-${ann.status.toLowerCase()}`}>
                                {!ann.isActive ? "Inactive" : ann.status.replace("_", " ")}
                              </span>
                            </td>
                            <td className="text-right">
                              <div className="nd-action-buttons">
                                <button
                                  className="nd-btn-icon"
                                  title={`Review ${ann.name}'s annotations (${ann.completedCount || 0} completed)`}
                                  onClick={() => navigate(`/reviewer?annotatorId=${ann.id}`)}
                                >
                                  <SearchCheck size={14} />
                                </button>
                                <button
                                  className="nd-btn-icon"
                                  title={ann.assignedRange && ann.assignedRange !== "None" ? "Edit assigned index range" : "Assign image index range"}
                                  onClick={() => {
                                    const userAsg = assignments.find((asg) => asg.assigneeId === ann.id);
                                    if (userAsg) {
                                      setAssignForm({
                                        assignmentId: userAsg.id,
                                        assigneeId: ann.id,
                                        startIndex: String(userAsg.startIndex),
                                        endIndex: String(userAsg.endIndex),
                                        confirmOverlap: false,
                                      });
                                    } else {
                                      setAssignForm({
                                        assignmentId: null,
                                        assigneeId: ann.id,
                                        startIndex: "",
                                        endIndex: "",
                                        confirmOverlap: false,
                                      });
                                    }
                                    fetchAvailableRanges(); setIsAssignRangeOpen(true);
                                  }}
                                >
                                  <Layers size={14} />
                                </button>
                                <button
                                  className="nd-btn-icon"
                                  title="Edit Annotator details"
                                  onClick={() => {
                                    setSelectedAnnotator({ ...ann, newPassword: "" });
                                    setIsEditAnnotatorOpen(true);
                                  }}
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  className={`nd-btn-icon ${ann.isActive ? "nd-icon-activate" : "nd-icon-deactivate"}`}
                                  title={ann.isActive ? "Active account (Click to deactivate)" : "Deactivated account (Click to activate)"}
                                  onClick={() => handleToggleAnnotatorStatus(ann)}
                                >
                                  {ann.isActive ? <UserCheck size={14} /> : <UserX size={14} />}
                                </button>
                                {(!ann.assignments || ann.assignments.length === 0) &&
                                  (ann.completedCount || 0) === 0 &&
                                  !reviewAssignments.some((r) => r.annotatorId === ann.id || r.reviewerId === ann.id) && (
                                    <button
                                      className="nd-btn-icon nd-icon-danger"
                                      title="Delete unused annotator (0 assignments)"
                                      onClick={() => {
                                        setAnnotatorToDelete(ann);
                                        setIsDeleteAnnotatorOpen(true);
                                      }}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: IMAGE RANGE ASSIGNMENTS */}
          {activeTab === "assignments" && (
            <div className="nd-tab-pane">
              {/* Range Overview Status Bar */}
              <section className="nd-card nd-range-overview-bar">
                <div className="nd-range-overview-left">
                  <div className="nd-range-overview-item">
                    <span className="nd-range-overview-label">Index boundaries</span>
                    <span className="nd-range-overview-value">
                      #{minDatasetImageId} — #{maxDatasetImageId.toLocaleString()}
                    </span>
                  </div>

                  <div className="nd-range-overview-divider" />

                  <div className="nd-range-overview-item">
                    <span className="nd-range-overview-label">Corpus allocated</span>
                    <span className="nd-range-overview-value">
                      {totalAssignedImages.toLocaleString()}{" "}
                      <span className="nd-range-overview-sub">/ {totalDatasetImages.toLocaleString()} ({allocationPercent}%)</span>
                    </span>
                  </div>

                  <div className="nd-range-progress-wrap">
                    <div className="nd-range-progress-track">
                      <div className="nd-range-progress-fill" style={{ width: `${allocationPercent}%` }} />
                    </div>
                    <span className="nd-range-overview-sub">
                      {unassignedImagesCount.toLocaleString()} images unassigned
                    </span>
                  </div>

                  <div className="nd-range-overview-divider" />

                  <div className="nd-range-overview-item">
                    <span className="nd-range-overview-label">Active partitions</span>
                    <span className="nd-range-overview-value">
                      {assignments.length}{" "}
                      <span className="nd-range-overview-sub">
                        {assignments.length === 1 ? "segment" : "segments"}
                      </span>
                    </span>
                  </div>
                </div>

                <button
                  className="nd-btn-primary nd-range-assign-btn"
                  onClick={() => {
                    setAssignForm({ assignmentId: null, assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
                    fetchAvailableRanges(); setIsAssignRangeOpen(true);
                  }}
                >
                  <Plus size={14} strokeWidth={2.4} />
                  <span>Assign range</span>
                </button>
              </section>

              {/* Assignments Table */}
              <section className="nd-card nd-table-card">
                <div className="nd-card-header">
                  <div>
                    <h2>All Assigned Partitions ({assignments.length})</h2>
                    <p className="nd-card-subtitle">Active index boundaries and assigned annotators</p>
                  </div>
                </div>

                <div className="nd-table-wrap">
                  <table className="nd-table">
                    <thead>
                      <tr>
                        <th>Range Window</th>
                        <th>Total Images</th>
                        <th>Assigned Annotator</th>
                        <th>Partition Type</th>
                        <th>Date Assigned</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        [1, 2, 3].map((idx) => (
                          <tr key={`asg-skel-${idx}`}>
                            <td><Skeleton width="100px" height="22px" style={{ borderRadius: "6px" }} /></td>
                            <td><Skeleton width="60px" height="14px" /></td>
                            <td>
                              <div className="nd-user-cell">
                                <Skeleton width="28px" height="28px" style={{ borderRadius: "50%" }} />
                                <Skeleton width="110px" height="13px" />
                              </div>
                            </td>
                            <td><Skeleton width="75px" height="20px" style={{ borderRadius: "6px" }} /></td>
                            <td><Skeleton width="85px" height="13px" /></td>
                            <td className="text-right"><Skeleton width="30px" height="24px" style={{ borderRadius: "6px", marginLeft: "auto" }} /></td>
                          </tr>
                        ))
                      ) : assignments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8 nd-text-muted">
                            No image ranges assigned yet in database. Click "Assign New Range" to create one.
                          </td>
                        </tr>
                      ) : (
                        assignments.map((asg) => {
                          const count = asg.endIndex - asg.startIndex + 1;
                          const isOverlap = assignments.some(
                            (other) =>
                              other.id !== asg.id &&
                              asg.startIndex <= other.endIndex &&
                              asg.endIndex >= other.startIndex
                          );

                          return (
                            <tr key={asg.id}>
                              <td>
                                <span className="nd-range-pill">
                                  #{asg.startIndex.toLocaleString()} — #{asg.endIndex.toLocaleString()}
                                </span>
                              </td>
                              <td className="font-semibold">
                                {count.toLocaleString()} images
                              </td>
                              <td>
                                <div className="flex items-center gap-2">
                                  <Avatar name={asg.assigneeName} size={24} />
                                  <span className="font-medium text-xs">{asg.assigneeName}</span>
                                </div>
                              </td>
                              <td>
                                {isOverlap ? (
                                  <span className="nd-tag-overlap">
                                    <AlertTriangle size={12} />
                                    <span>Cross-Validation Overlap</span>
                                  </span>
                                ) : (
                                  <span className="nd-tag-unique">
                                    <Check size={13} strokeWidth={2.4} />
                                    <span>Unique segment</span>
                                  </span>
                                )}
                              </td>
                              <td className="text-xs nd-text-muted">
                                {asg.createdAt ? new Date(asg.createdAt).toLocaleDateString() : "Recent"}
                              </td>
                              <td className="text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    className="nd-btn-icon text-muted hover:text-white"
                                    title="Edit assignment range"
                                    onClick={() => {
                                      setAssignForm({
                                        assignmentId: asg.id,
                                        assigneeId: asg.assigneeId,
                                        startIndex: String(asg.startIndex),
                                        endIndex: String(asg.endIndex),
                                        confirmOverlap: false,
                                      });
                                      fetchAvailableRanges(); setIsAssignRangeOpen(true);
                                    }}
                                  >
                                    <Edit3 size={14} />
                                  </button>
                                  <button
                                    className="nd-btn-icon text-red-500 hover:bg-red-500/10"
                                    title="Remove assignment"
                                    onClick={() => {
                                      setAssignmentToDelete(asg);
                                      setIsDeleteConfirmOpen(true);
                                    }}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Peer Review Assignments Table */}
              <section className="nd-card nd-table-card" style={{ marginTop: "24px" }}>
                <div className="nd-card-header">
                  <div>
                    <h2>Peer Review Assignments ({reviewAssignments.length})</h2>
                    <p className="nd-card-subtitle">
                      Active review boundaries and assigned peer reviewers
                    </p>
                  </div>
                  <button
                    className="nd-btn-primary"
                    onClick={() => {
                      setReviewForm({ annotatorId: "", reviewerId: "", startIndex: "", endIndex: "" });
                      setIsAssignReviewOpen(true);
                    }}
                  >
                    <Plus size={14} strokeWidth={2.4} />
                    <span>Assign Peer Review</span>
                  </button>
                </div>

                <div className="nd-table-wrap">
                  <table className="nd-table">
                    <thead>
                      <tr>
                        <th>Range Window</th>
                        <th>Total Images</th>
                        <th>Target Annotator</th>
                        <th>Assigned Reviewer</th>
                        <th>Review Status</th>
                        <th>Date Assigned</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        [1, 2].map((idx) => (
                          <tr key={`rev-skel-${idx}`}>
                            <td><Skeleton width="100px" height="22px" style={{ borderRadius: "6px" }} /></td>
                            <td><Skeleton width="60px" height="14px" /></td>
                            <td>
                              <div className="nd-user-cell">
                                <Skeleton width="28px" height="28px" style={{ borderRadius: "50%" }} />
                                <Skeleton width="110px" height="13px" />
                              </div>
                            </td>
                            <td>
                              <div className="nd-user-cell">
                                <Skeleton width="28px" height="28px" style={{ borderRadius: "50%" }} />
                                <Skeleton width="110px" height="13px" />
                              </div>
                            </td>
                            <td><Skeleton width="90px" height="20px" style={{ borderRadius: "6px" }} /></td>
                            <td><Skeleton width="85px" height="13px" /></td>
                            <td className="text-right"><Skeleton width="30px" height="24px" style={{ borderRadius: "6px", marginLeft: "auto" }} /></td>
                          </tr>
                        ))
                      ) : reviewAssignments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 nd-text-muted">
                            No peer review assignments created yet. Review is optional; click "Assign Peer Review" to create one.
                          </td>
                        </tr>
                      ) : (
                        reviewAssignments.map((rev) => (
                          <tr key={rev.id}>
                            <td>
                              <span className="nd-range-pill">
                                #{rev.startIndex.toLocaleString()} — #{rev.endIndex.toLocaleString()}
                              </span>
                            </td>
                            <td className="font-semibold">
                              {rev.totalImages.toLocaleString()} images
                            </td>
                            <td>
                              <div className="flex items-center gap-2">
                                <Avatar name={rev.annotatorName} size={24} />
                                <span className="font-medium text-xs">{rev.annotatorName}</span>
                              </div>
                            </td>
                            <td>
                              <div className="flex items-center gap-2">
                                <Avatar name={rev.reviewerName} size={24} />
                                <span className="font-medium text-xs">{rev.reviewerName}</span>
                              </div>
                            </td>
                            <td>
                              {rev.progress === 100 ? (
                                <span className="nd-tag-unique">
                                  <Check size={13} strokeWidth={2.4} />
                                  <span>{rev.approvedCount} / {rev.totalImages} Verified</span>
                                </span>
                              ) : rev.approvedCount > 0 || rev.revisionCount > 0 ? (
                                <span className="nd-tag-overlap">
                                  <Clock size={12} />
                                  <span>{rev.approvedCount} / {rev.totalImages} ({rev.progress}%)</span>
                                </span>
                              ) : (
                                <span
                                  className="nd-tag-overlap"
                                  style={{
                                    color: "var(--ink-muted)",
                                    borderColor: "var(--border)",
                                    background: "rgba(255, 255, 255, 0.04)",
                                  }}
                                >
                                  <Clock size={12} />
                                  <span>Pending review</span>
                                </span>
                              )}
                            </td>
                            <td className="text-xs nd-text-muted">
                              {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : "Recent"}
                            </td>
                            <td className="text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  className="nd-btn-icon text-red-500 hover:bg-red-500/10"
                                  title="Remove review assignment"
                                  onClick={() => {
                                    setReviewToDelete(rev);
                                    setIsDeleteReviewOpen(true);
                                  }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: STATISTICS & ANALYTICS */}
          {activeTab === "statistics" && (
            <div className="nd-tab-pane">
              <div className="nd-stats-grid" aria-label="Key metrics">
                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Total Dataset</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{totalDatasetImages.toLocaleString()}</strong>
                      <small>Standard printed Khmer images (1–{totalDatasetImages.toLocaleString()})</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Pending Work</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{pendingImages.toLocaleString()}</strong>
                      <small>Images awaiting text correction</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Completed</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="90px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{uniqueCompletedImages.toLocaleString()}</strong>
                      <small>{overallProgressPercentage}% of full training corpus</small>
                    </>
                  )}
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Reviewed</span>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton width="50px" height="30px" />
                      <Skeleton width="130px" height="12px" />
                    </>
                  ) : (
                    <>
                      <strong className="nd-stat-val">{reviewedImages.toLocaleString()}</strong>
                      <small>{reviewedProgressPercentage}% of completed work approved</small>
                    </>
                  )}
                </div>
              </div>

              <section className="nd-card nd-chart-card">
                <div className="nd-card-header">
                  <div>
                    <h2>Annotation Production by Annotator</h2>
                    <p className="nd-card-subtitle">Volume breakdown of validated Khmer text records</p>
                  </div>
                  <button className="nd-btn-jsonl" onClick={() => setIsExportJsonlOpen(true)}>
                    <Download size={14} /> Export Dataset
                  </button>
                </div>
                <div className="nd-chart-container" style={{ height: "300px" }}>
                  {loading ? (
                    <div className="flex flex-col gap-3 p-4 h-64 justify-center">
                      <Skeleton height="36px" width="100%" />
                      <Skeleton height="50px" width="92%" />
                      <Skeleton height="40px" width="96%" />
                      <Skeleton height="24px" width="60%" />
                    </div>
                  ) : chartData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-xs nd-text-muted">
                      <Users size={28} className="mb-2 opacity-40" />
                      <span>No annotators in database yet to display analytics.</span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart key={`analytics-${chartKey}`} data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#3F3F46" : "#E5E7EB"} />
                        <XAxis dataKey="name" tick={{ fill: isDark ? "#A1A1AA" : "#6B7280", fontSize: 12 }} />
                        <YAxis tick={{ fill: isDark ? "#A1A1AA" : "#6B7280", fontSize: 12 }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "10px",
                            background: isDark ? "#27272A" : "#FFFFFF",
                            border: `1px solid ${isDark ? "#3F3F46" : "#E5E7EB"}`,
                            color: isDark ? "#F9FAFB" : "#1F2937",
                            boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
                          }}
                        />
                        <Legend wrapperStyle={{ paddingTop: "14px", color: isDark ? "#A1A1AA" : "#6B7280" }} />
                        <Bar
                          dataKey="Completed"
                          fill={isDark ? "#BEF264" : "#84CC16"}
                          name="Completed Annotations"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={true}
                          animationDuration={350}
                        />
                        <Bar
                          dataKey="Remaining"
                          fill={isDark ? "#A78BFA" : "#CBD5E1"}
                          name="Remaining Assigned"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={true}
                          animationDuration={350}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: DATASET UPLOAD */}
          {activeTab === "dataset" && (
            <div className="nd-tab-pane">
              <DatasetUploadTab
                onDone={() => {
                  setActiveTab("assignments");
                  fetchBackendData();
                }}
              />
            </div>
          )}

          {/* TAB 6: REVIEW WORK */}
          {activeTab === "review" && (
            <div className="nd-tab-pane rev-tab-pane">
              <ReviewTab />
            </div>
          )}
        </main>
      </div>

      {/* MODAL 1: CREATE ANNOTATOR */}
      {isCreateAnnotatorOpen && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box">
            <div className="nd-modal-header">
              <div>
                <h2>Create New Annotator</h2>
                <p>Register a team member to assign Khmer image partitions</p>
              </div>
              <button className="nd-modal-close" onClick={() => setIsCreateAnnotatorOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAnnotator} className="nd-modal-form">
              <div className="nd-form-row">
                <div className="nd-form-group">
                  <label>First Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Socheat"
                    value={newAnnotatorForm.firstName}
                    onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, firstName: e.target.value })}
                  />
                </div>
                <div className="nd-form-group">
                  <label>Last Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Som"
                    value={newAnnotatorForm.lastName}
                    onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className="nd-form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="name@organization.com"
                  value={newAnnotatorForm.email}
                  onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, email: e.target.value })}
                />
              </div>

              <div className="nd-form-group">
                <label>Username *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. socheatsom"
                  value={newAnnotatorForm.username}
                  onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, username: e.target.value })}
                />
              </div>

              <div className="nd-form-group">
                <label>Temporary Password * (min. 8 characters)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={newAnnotatorForm.password}
                  onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, password: e.target.value })}
                />
              </div>

              <div className="nd-form-group">
                <label>Notes / Domain Specialty (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Specialized in classical Khmer script verification"
                  value={newAnnotatorForm.notes}
                  onChange={(e) => setNewAnnotatorForm({ ...newAnnotatorForm, notes: e.target.value })}
                />
              </div>

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => setIsCreateAnnotatorOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="nd-btn-primary">
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT ANNOTATOR */}
      {isEditAnnotatorOpen && selectedAnnotator && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box">
            <div className="nd-modal-header">
              <div>
                <h2>Edit Annotator</h2>
                <p>Modify account information for {selectedAnnotator.name}</p>
              </div>
              <button className="nd-modal-close" onClick={() => setIsEditAnnotatorOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditAnnotator} className="nd-modal-form">
              <div className="nd-form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  required
                  value={selectedAnnotator.name}
                  onChange={(e) => setSelectedAnnotator({ ...selectedAnnotator, name: e.target.value })}
                />
              </div>

              <div className="nd-form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  value={selectedAnnotator.email}
                  onChange={(e) => setSelectedAnnotator({ ...selectedAnnotator, email: e.target.value })}
                />
              </div>

              <div className="nd-form-group">
                <label>Reset Password (Optional)</label>
                <input
                  type="password"
                  placeholder="Leave empty to keep current password (min. 8 characters)"
                  minLength={8}
                  value={selectedAnnotator.newPassword || ""}
                  onChange={(e) =>
                    setSelectedAnnotator({ ...selectedAnnotator, newPassword: e.target.value })
                  }
                />
              </div>

              <div className="nd-form-group">
                <label className="flex items-center gap-2 cursor-pointer mt-2">
                  <input
                    type="checkbox"
                    checked={selectedAnnotator.isActive}
                    onChange={(e) =>
                      setSelectedAnnotator({ ...selectedAnnotator, isActive: e.target.checked })
                    }
                  />
                  <span className="text-xs font-semibold">
                    Account is Active and permitted to access annotator tool
                  </span>
                </label>
              </div>

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => setIsEditAnnotatorOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="nd-btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ASSIGN IMAGE RANGE (With Overlap Detection) */}
      {isAssignRangeOpen && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box">
            <div className="nd-modal-header">
              <div>
                <h2>{assignForm.assignmentId ? "Edit Image Index Range" : "Assign Image Index Range"}</h2>
                <p>
                  {assignForm.assignmentId
                    ? "Update the assigned image index boundaries for this annotator"
                    : `Partition images from the Khmer OCR dataset (IDs #${minDatasetImageId} to #${maxDatasetImageId.toLocaleString()} — ${totalDatasetImages.toLocaleString()} total images)`}
                </p>
              </div>
              <button
                className="nd-modal-close"
                onClick={() => {
                  setIsAssignRangeOpen(false);
                  setAssignForm({ assignmentId: null, assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
                  setAssignFormError(null);
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignRange} className="nd-modal-form">
              <div className="nd-form-group">
                <label>Select Annotator *</label>
                <select
                  required
                  value={assignForm.assigneeId}
                  onChange={(e) => setAssignForm({ ...assignForm, assigneeId: e.target.value })}
                >
                  <option value="">-- Choose an annotator --</option>
                  {annotators
                    .filter((a) => a.isActive)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.email}) — current: {a.assignedRange}
                      </option>
                    ))}
                </select>
              </div>

              <div className="nd-form-row">
                <div className="nd-form-group">
                  <label>Start Image Index * (min: {minDatasetImageId})</label>
                  <input
                    type="number"
                    min={minDatasetImageId}
                    max={maxDatasetImageId}
                    required
                    className={(detectedOverlaps.length > 0 || !!nonExistentRangeInfo) ? "has-conflict" : ""}
                    placeholder={`e.g. ${minDatasetImageId}`}
                    value={assignForm.startIndex}
                    onChange={(e) => { setAssignForm({ ...assignForm, startIndex: e.target.value }); setAssignFormError(null); }}
                  />
                </div>
                <div className="nd-form-group">
                  <label>End Image Index * (max: {maxDatasetImageId})</label>
                  <input
                    type="number"
                    min={minDatasetImageId}
                    max={maxDatasetImageId}
                    required
                    className={(detectedOverlaps.length > 0 || !!nonExistentRangeInfo) ? "has-conflict" : ""}
                    placeholder={`e.g. ${maxDatasetImageId}`}
                    value={assignForm.endIndex}
                    onChange={(e) => { setAssignForm({ ...assignForm, endIndex: e.target.value }); setAssignFormError(null); }}
                  />
                </div>
              </div>

              {/* Range Preview Badge */}
              <div className="nd-preview-box">
                <span className="nd-text-muted">Calculated Batch Size:</span>
                <strong>
                  {assignRangeCount > 0
                    ? `${assignRangeCount.toLocaleString()} Images`
                    : `Enter valid range (#${minDatasetImageId}–#${maxDatasetImageId.toLocaleString()})`}
                </strong>
              </div>

              {/* Non-existent or deleted range warning */}
              {nonExistentRangeInfo && (
                <div className="nd-conflict-notice">
                  <AlertTriangle size={15} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span>{nonExistentRangeInfo.message}</span>
                    {nonExistentRangeInfo.suggestions && nonExistentRangeInfo.suggestions.length > 0 && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                        <span>Valid ranges available:</span>
                        {nonExistentRangeInfo.suggestions.map((sug, i) => (
                          <button
                            key={i}
                            type="button"
                            className="nd-badge-count"
                            style={{ border: "1px solid var(--border-color)", background: "var(--bg-card)", cursor: "pointer", padding: "2px 6px" }}
                            onClick={() => { setAssignForm({ ...assignForm, startIndex: String(sug.start), endIndex: String(sug.end) }); setAssignFormError(null); }}
                          >
                            Apply #{sug.start}–#{sug.end}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Minimal Clean Conflict Notice */}
              {detectedOverlaps.length > 0 && (
                <div className="nd-conflict-notice">
                  <AlertTriangle size={15} />
                  <span>
                    Range conflicts with{" "}
                    {detectedOverlaps.map((ov, i) => (
                      <span key={ov.id}>
                        {i > 0 && ", "}
                        <strong>{ov.assigneeName}</strong> (#{ov.startIndex}–#{ov.endIndex})
                      </span>
                    ))}
                  </span>
                </div>
              )}

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => {
                    setIsAssignRangeOpen(false);
                    setAssignForm({ assignmentId: null, assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
                    setAssignFormError(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignRangeCount === 0 || detectedOverlaps.length > 0 || !!nonExistentRangeInfo}
                  className="nd-btn-primary"
                >
                  {assignForm.assignmentId ? "Save Range Changes" : "Confirm & Assign Range"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSIGN PEER REVIEW */}
      {isAssignReviewOpen && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box">
            <div className="nd-modal-header">
              <div>
                <h2>Assign Peer Review (Optional)</h2>
                <p>
                  Assign an active annotator to review another annotator's completed work (duplicate review indices are strictly prevented)
                </p>
              </div>
              <button
                className="nd-modal-close"
                onClick={() => {
                  setIsAssignReviewOpen(false);
                  setReviewForm({ annotatorId: "", reviewerId: "", startIndex: "", endIndex: "" });
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignReview} className="nd-modal-form">
              {/* Step 1: Target Annotator */}
              <div className="nd-form-group">
                <label>Target Annotator (Whose Work Will Be Reviewed) *</label>
                <select
                  required
                  value={reviewForm.annotatorId}
                  onChange={(e) => {
                    const targetId = e.target.value;
                    const matchingBatch = eligibleBatches.find((b) => b.annotatorId === targetId);
                    setReviewForm({
                      ...reviewForm,
                      annotatorId: targetId,
                      startIndex: matchingBatch ? String(matchingBatch.startIndex) : reviewForm.startIndex,
                      endIndex: matchingBatch ? String(matchingBatch.endIndex) : reviewForm.endIndex,
                    });
                  }}
                >
                  <option value="">-- Choose target annotator --</option>
                  {annotators
                    .filter((a) => a.isActive)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.completedCount || 0} completed images) — range: {a.assignedRange}
                      </option>
                    ))}
                </select>
              </div>

              {/* Step 2: Assigned Reviewer (Peer) - Filters out target annotator to strictly prevent self-review */}
              <div className="nd-form-group">
                <label>Assigned Reviewer (Must be a different peer annotator) *</label>
                <select
                  required
                  value={reviewForm.reviewerId}
                  onChange={(e) => setReviewForm({ ...reviewForm, reviewerId: e.target.value })}
                >
                  <option value="">-- Choose reviewing annotator --</option>
                  {annotators
                    .filter((a) => a.isActive && a.id !== reviewForm.annotatorId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (@{a.username})
                      </option>
                    ))}
                </select>
                {reviewForm.annotatorId && (
                  <span className="text-[11px] nd-text-muted mt-1 block">
                    Target annotator is automatically excluded from this dropdown to prevent self-review.
                  </span>
                )}
              </div>

              {/* Step 3: Range */}
              <div className="nd-form-row">
                <div className="nd-form-group">
                  <label>Start Image Index * (min: {minDatasetImageId})</label>
                  <input
                    type="number"
                    min={minDatasetImageId}
                    max={maxDatasetImageId}
                    required
                    className={detectedReviewOverlaps.length > 0 ? "has-conflict" : ""}
                    placeholder={`e.g. ${minDatasetImageId}`}
                    value={reviewForm.startIndex}
                    onChange={(e) => setReviewForm({ ...reviewForm, startIndex: e.target.value })}
                  />
                </div>
                <div className="nd-form-group">
                  <label>End Image Index * (max: {maxDatasetImageId})</label>
                  <input
                    type="number"
                    min={minDatasetImageId}
                    max={maxDatasetImageId}
                    required
                    className={detectedReviewOverlaps.length > 0 ? "has-conflict" : ""}
                    placeholder={`e.g. ${maxDatasetImageId}`}
                    value={reviewForm.endIndex}
                    onChange={(e) => setReviewForm({ ...reviewForm, endIndex: e.target.value })}
                  />
                </div>
              </div>

              {/* Preview Batch Size */}
              <div className="nd-preview-box">
                <span className="nd-text-muted">Calculated Review Batch:</span>
                <strong>
                  {reviewRangeCount > 0
                    ? `${reviewRangeCount.toLocaleString()} Images to Review`
                    : "Enter valid index range"}
                </strong>
              </div>

              {/* Minimal Clean Review Conflict Notice */}
              {detectedReviewOverlaps.length > 0 && (
                <div className="nd-conflict-notice">
                  <AlertTriangle size={15} />
                  <span>
                    Review already assigned:{" "}
                    {detectedReviewOverlaps.map((ov, i) => (
                      <span key={ov.id}>
                        {i > 0 && ", "}
                        <strong>{ov.reviewerName}</strong> (#{ov.startIndex}–#{ov.endIndex})
                      </span>
                    ))}
                  </span>
                </div>
              )}

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => {
                    setIsAssignReviewOpen(false);
                    setReviewForm({ annotatorId: "", reviewerId: "", startIndex: "", endIndex: "" });
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    reviewRangeCount === 0 ||
                    detectedReviewOverlaps.length > 0 ||
                    !reviewForm.annotatorId ||
                    !reviewForm.reviewerId
                  }
                  className="nd-btn-primary"
                >
                  Confirm & Assign Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE REVIEW CONFIRMATION */}
      {isDeleteReviewOpen && reviewToDelete && (
        <div
          className="nd-modal-overlay"
          onClick={() => {
            if (!isDeletingReview) {
              setIsDeleteReviewOpen(false);
              setReviewToDelete(null);
            }
          }}
        >
          <div
            className="dialog"
            role="alertdialog"
            aria-labelledby="dialog-title-review"
            aria-describedby="dialog-text-review"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Trash bin icon (see-through) */}
            <div className="dialog__icon-wrapper" aria-hidden="true">
              <Trash2 size={26} strokeWidth={2} />
            </div>

            <h2 className="dialog__title" id="dialog-title-review">Remove Review</h2>
            <p className="dialog__text" id="dialog-text-review">
              Are you sure you want to remove review for images #{reviewToDelete.startIndex}–#{reviewToDelete.endIndex}?
            </p>

            <div className="dialog__actions">
              <button
                className="btn btn--cancel"
                type="button"
                disabled={isDeletingReview}
                onClick={() => {
                  if (!isDeletingReview) {
                    setIsDeleteReviewOpen(false);
                    setReviewToDelete(null);
                  }
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn--delete"
                type="button"
                disabled={isDeletingReview}
                onClick={handleDeleteReview}
              >
                {isDeletingReview ? (
                  <>
                    <Loader2 size={18} className="nd-spinner" />
                    <span>Removing...</span>
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: EXPORT JSONL */}
      {isExportJsonlOpen && (
        <div
          className="nd-modal-overlay"
          onClick={() => {
            if (!isExportingJsonl) setIsExportJsonlOpen(false);
          }}
        >
          <div
            className="nd-modal-box nd-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nd-modal-header">
              <div>
                <h2>Export Ground-Truth Dataset (JSONL)</h2>
                <p>Generate valid UTF-8 formatted dataset for Khmer OCR LLM pre-training from database</p>
              </div>
              <button
                className="nd-modal-close"
                disabled={isExportingJsonl}
                onClick={() => {
                  if (!isExportingJsonl) setIsExportJsonlOpen(false);
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="nd-modal-form">
              <div className="nd-form-group">
                <label>Annotation Status Filter</label>
                <select
                  disabled={isExportingJsonl}
                  value={exportSettings.scope}
                  onChange={(e) => setExportSettings({ ...exportSettings, scope: e.target.value })}
                >
                  <option value="COMPLETED">Annotator Saved</option>
                  <option value="APPROVED">Reviewer Approved</option>
                  <option value="ALL">All Available (Including In-Progress)</option>
                </select>
              </div>

              <div className="nd-form-group">
                <label>Filter by Annotator</label>
                <select
                  disabled={isExportingJsonl}
                  value={exportSettings.annotatorId}
                  onChange={(e) => setExportSettings({ ...exportSettings, annotatorId: e.target.value })}
                >
                  <option value="ALL">All Annotators (Full Corpus)</option>
                  {annotators.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.completedCount || 0} completed)
                    </option>
                  ))}
                </select>
              </div>

              <div className="nd-form-group">
                <label className={`flex items-center gap-2 ${isExportingJsonl ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                  <input
                    type="checkbox"
                    disabled={isExportingJsonl}
                    checked={exportSettings.deduplicate}
                    onChange={(e) =>
                      setExportSettings({ ...exportSettings, deduplicate: e.target.checked })
                    }
                  />
                  <span className="text-xs font-semibold">
                    Deduplicate cross-annotated images (Export one ground-truth per image ID)
                  </span>
                </label>
              </div>

              <div className="nd-jsonl-preview">
                <div className="nd-jsonl-bar">
                  <span>Output Preview (Live Database UTF-8 JSONL)</span>
                  <span className="nd-tag-green">
                    {exportSettings.scope === "APPROVED"
                      ? "Reviewer Approved"
                      : exportSettings.scope === "COMPLETED"
                      ? "Annotator Saved"
                      : "All Dataset"}
                  </span>
                </div>
                <pre className="nd-jsonl-code">
                  <code className="block overflow-x-auto">
                    {`{"book_id":"655ea1ca8936848736e522f9","path":"./images/655ea1ca8936848736e522f9_9.png","content":"<h>សកម្មភាពទី១</h>\\nមេរៀនទី១...","corrected_output":"<h>សកម្មភាពទី១</h>\\nមេរៀនទី១..."}`}
                  </code>
                </pre>
              </div>

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  disabled={isExportingJsonl}
                  onClick={() => setIsExportJsonlOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="nd-btn-accent"
                  disabled={isExportingJsonl}
                  onClick={handleExportJSONL}
                >
                  {isExportingJsonl ? (
                    <>
                      <Loader2 size={15} className="nd-spinner" />
                      <span>Exporting Dataset...</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>Download .jsonl File</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DELETE ANNOTATOR CONFIRMATION */}
      {isDeleteAnnotatorOpen && annotatorToDelete && (
        <div
          className="nd-modal-overlay"
          onClick={() => {
            if (!isDeletingAnnotator) {
              setIsDeleteAnnotatorOpen(false);
              setAnnotatorToDelete(null);
            }
          }}
        >
          <div
            className="dialog"
            role="alertdialog"
            aria-labelledby="delete-ann-dialog-title"
            aria-describedby="delete-ann-dialog-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog__icon-wrapper" aria-hidden="true">
              <Trash2 size={26} strokeWidth={2} />
            </div>

            <h2 className="dialog__title" id="delete-ann-dialog-title">Delete Annotator</h2>
            <p className="dialog__text" id="delete-ann-dialog-text">
              Are you sure you want to permanently delete {annotatorToDelete.name} (@{annotatorToDelete.username})? This account has 0 assignments and 0 annotations.
            </p>

            <div className="dialog__actions">
              <button
                className="btn btn--cancel"
                type="button"
                disabled={isDeletingAnnotator}
                onClick={() => {
                  if (!isDeletingAnnotator) {
                    setIsDeleteAnnotatorOpen(false);
                    setAnnotatorToDelete(null);
                  }
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn--delete"
                type="button"
                disabled={isDeletingAnnotator}
                onClick={handleDeleteAnnotator}
              >
                {isDeletingAnnotator ? (
                  <>
                    <Loader2 size={18} className="nd-spinner" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: DELETE ASSIGNMENT CONFIRMATION */}
      {isDeleteConfirmOpen && assignmentToDelete && (
        <div
          className="nd-modal-overlay"
          onClick={() => {
            if (!isDeletingAssignment) {
              setIsDeleteConfirmOpen(false);
              setAssignmentToDelete(null);
            }
          }}
        >
          <div
            className="dialog"
            role="alertdialog"
            aria-labelledby="dialog-title"
            aria-describedby="dialog-text"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Trash bin icon (see-through) */}
            <div className="dialog__icon-wrapper" aria-hidden="true">
              <Trash2 size={26} strokeWidth={2} />
            </div>

            <h2 className="dialog__title" id="dialog-title">Delete Assignment</h2>
            <p className="dialog__text" id="dialog-text">
              Are you sure you want to remove images #{assignmentToDelete.startIndex}–#{assignmentToDelete.endIndex} from {assignmentToDelete.assigneeName}?
            </p>

            <div className="dialog__actions">
              <button
                className="btn btn--cancel"
                type="button"
                disabled={isDeletingAssignment}
                onClick={() => {
                  if (!isDeletingAssignment) {
                    setIsDeleteConfirmOpen(false);
                    setAssignmentToDelete(null);
                  }
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn--delete"
                type="button"
                disabled={isDeletingAssignment}
                onClick={handleDeleteAssignment}
              >
                {isDeletingAssignment ? (
                  <>
                    <Loader2 size={18} className="nd-spinner" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Dual-Theme Color System & Modern Fintech Aesthetics
const dualThemeStyles = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap');

/* Default Light Theme */
.nd-root,
.nd-root.light-theme {
  --bg-app: #F0F2F5;
  --bg-card: #FFFFFF;
  --bg-card-subtle: #F9FAFB;
  --bg-sidebar: #FFFFFF;
  --text-main: #1F2937;
  --text-muted: #6B7280;
  --border-color: #E5E7EB;
  --border-subtle: #F3F4F6;
  --accent-lime: #84CC16;
  --accent-lime-ink: #FFFFFF;
  --accent-lime-active: #1F2937;
  --accent-violet: #A78BFA;
  --accent-violet-bg: #F5F3FF;
  --stat-bg-1: var(--bg-card);
  --stat-bg-2: var(--bg-card);
  --stat-bg-3: var(--bg-card);
  --stat-bg-4: var(--bg-card);
  --stat-dot-1: #64748B;
  --stat-dot-2: #84CC16;
  --stat-dot-3: #3B82F6;
  --stat-dot-4: #F59E0B;
  --shadow-card: 0 4px 20px -2px rgba(31, 41, 55, 0.05);
  --banner-bg: #FFFFFF;
  --banner-text: #1F2937;
  --banner-sub: #6B7280;
  --progress-fill: linear-gradient(90deg, #6366F1 0%, #8B5CF6 50%, #A855F7 100%);
  --progress-glow: 0 0 16px rgba(139, 92, 246, 0.35);
  --guideline-bg: #F0FDF4;
  --guideline-border: #DCFCE7;
  --guideline-text: #166534;
  --tag-overlap-bg: #FEF3C7;
  --tag-overlap-text: #92400E;
  --tag-unique-bg: #ECFDF5;
  --tag-unique-text: #15803D;
  --avatar-bg: #E2E8F0;
  --avatar-text: #1E293B;
  font-family: 'Outfit', 'Koh Santepheap', system-ui, -apple-system, sans-serif;
  color: var(--text-main);
  background: var(--bg-app);
  height: 100vh;
  max-height: 100vh;
  width: 100%;
  overflow: hidden;
  position: fixed;
  inset: 0;
  transition: background-color 0.25s ease, color 0.25s ease;
}

:root[data-lang="km"] .nd-root,
[data-lang="km"] .nd-root,
:root[data-lang="km"] .nd-root button,
:root[data-lang="km"] .nd-root input,
:root[data-lang="km"] .nd-root select {
  font-family: 'Battambang', 'Koh Santepheap', system-ui, sans-serif !important;
}

/* Dark Theme */
.nd-root.dark-theme,
:root[data-theme="dark"] .nd-root,
.dark .nd-root {
  --bg-app: #18181B;
  --bg-card: #27272A;
  --bg-card-subtle: #1F1F23;
  --bg-sidebar: #1F1F23;
  --text-main: #F9FAFB;
  --text-muted: #A1A1AA;
  --border-color: #3F3F46;
  --border-subtle: #2E2E33;
  --accent-lime: #BEF264;
  --accent-lime-ink: #18181B;
  --accent-lime-active: #18181B;
  --accent-violet: #A78BFA;
  --accent-violet-bg: #2E1F4D;
  --stat-bg-1: var(--bg-card);
  --stat-bg-2: var(--bg-card);
  --stat-bg-3: var(--bg-card);
  --stat-bg-4: var(--bg-card);
  --stat-dot-1: #A1A1AA;
  --stat-dot-2: #BEF264;
  --stat-dot-3: #60A5FA;
  --stat-dot-4: #FBBF24;
  --shadow-card: 0 4px 20px -2px rgba(0, 0, 0, 0.4);
  --banner-bg: #27272A;
  --banner-text: #F9FAFB;
  --banner-sub: #A1A1AA;
  --progress-fill: linear-gradient(90deg, #818CF8 0%, #A78BFA 50%, #C084FC 100%);
  --progress-glow: 0 0 18px rgba(167, 139, 250, 0.45);
  --guideline-bg: #1B2B1B;
  --guideline-border: #2D4A2D;
  --guideline-text: #BEF264;
  --tag-overlap-bg: #3E2B15;
  --tag-overlap-text: #FDE68A;
  --tag-unique-bg: #153420;
  --tag-unique-text: #BEF264;
  --avatar-bg: #3F3F46;
  --avatar-text: #F9FAFB;
  color: var(--text-main);
  background: var(--bg-app);
}

.nd-root, .nd-root * {
  box-sizing: border-box;
}

.nd-shell {
  display: flex;
  height: 100vh;
  max-height: 100vh;
  width: 100%;
  overflow: hidden;
}

/* Sidebar Styling */
.nd-sidebar {
  width: 250px;
  height: 100vh;
  max-height: 100vh;
  flex-shrink: 0;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  padding: 16px 14px;
  gap: 12px;
  overflow: hidden;
  box-sizing: border-box;
  transition: all 0.25s ease;
}

/* Custom Sleek Scrollbars */
.nd-content-area::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.nd-content-area::-webkit-scrollbar-track {
  background: transparent;
}

.nd-content-area::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 9999px;
}

.nd-content-area::-webkit-scrollbar-thumb:hover {
  background: var(--text-muted);
}

.nd-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 8px 10px;
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;
}

.nd-brand-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  display: grid;
  place-items: center;
}

.nd-brand-title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  display: block;
  color: var(--text-main);
}

.nd-brand-sub {
  font-size: 10px;
  color: var(--text-muted);
  display: block;
  font-weight: 500;
}

.nd-nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.nd-nav-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
  width: 100%;
  text-align: left;
}

.nd-nav-btn:hover {
  background: var(--bg-card-subtle);
  color: var(--text-main);
}

.nd-nav-btn.is-active {
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  font-weight: 600;
}

.nd-badge-count {
  margin-left: auto;
  font-size: 10px;
  background: rgba(0,0,0,0.06);
  padding: 2px 7px;
  border-radius: 6px;
}

.nd-sidebar-quick {
  margin-top: auto;
  flex-shrink: 0;
}

.nd-quick-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.nd-quick-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.nd-quick-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.nd-quick-stat strong {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-main);
}

.nd-quick-sub {
  font-size: 11px;
  color: var(--text-muted);
  margin-left: 4px;
}

.nd-progress-track {
  height: 6px;
  background: var(--border-color);
  border-radius: 10px;
  overflow: hidden;
}

.nd-progress-fill {
  height: 100%;
  background: var(--accent-lime);
  border-radius: 10px;
}

.nd-quick-pct {
  font-size: 10px;
  color: var(--accent-lime);
  font-weight: 600;
}

.nd-btn-export-quick {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 7px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.nd-btn-export-quick:hover {
  background: var(--border-color);
}

.nd-sidebar-footer {
  border-top: 1px solid var(--border-color);
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.nd-admin-profile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 6px;
}

.nd-admin-info strong {
  font-size: 12px;
  display: block;
  color: var(--text-main);
}

.nd-role-tag {
  font-size: 8px;
  font-weight: 700;
  background: var(--border-color);
  color: var(--text-muted);
  padding: 1px 5px;
  border-radius: 4px;
  display: inline-block;
}

.nd-footer-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nd-theme-switch-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-muted);
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-theme-switch-btn:hover {
  color: var(--text-main);
  border-color: var(--text-muted);
}

.nd-logout-btn {
  color: #EF4444;
}

.nd-logout-btn:hover {
  background: rgba(239, 68, 68, 0.1) !important;
}

/* Main Content Area */
.nd-content-area {
  flex: 1;
  min-width: 0;
  height: 100vh;
  max-height: 100vh;
  padding: 34px 44px 56px;
  display: flex;
  flex-direction: column;
  gap: 32px;
  overflow-y: auto;
  overflow-x: hidden;
  box-sizing: border-box;
}

.nd-topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  padding-right: 56px;
}

.nd-breadcrumbs {
  font-size: 11px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 6px;
}

.nd-crumb-active {
  color: var(--text-main);
  font-weight: 600;
}

.nd-page-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-top: 4px;
  color: var(--text-main);
}

.nd-topbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Buttons */
.nd-btn-primary {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  border: none;
  padding: 9px 15px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-btn-primary:hover {
  filter: brightness(0.94);
}

.nd-btn-accent {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-card);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 9px 15px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-btn-accent:hover {
  border-color: var(--accent-lime);
}
.nd-btn-accent:disabled,
.nd-btn-primary:disabled,
.nd-btn-outline:disabled {
  opacity: 0.55;
  cursor: not-allowed !important;
  pointer-events: none !important;
  filter: none !important;
  border-color: var(--border-color) !important;
}

.nd-btn-jsonl {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-card);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 9px 15px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-btn-jsonl:hover {
  background: var(--bg-card-subtle);
}

.nd-btn-theme {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-btn-theme:hover {
  border-color: var(--accent-lime);
}

.nd-btn-outline {
  display: flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 9px 13px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.nd-btn-outline:hover {
  background: var(--bg-card-subtle);
}

.nd-btn-danger {
  background: #EF4444;
  color: #fff;
  border: none;
  padding: 9px 15px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.nd-btn-icon {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nd-btn-icon:hover {
  background: var(--bg-card-subtle);
}

.nd-icon-deactivate {
  color: #F59E0B;
}
.nd-icon-activate {
  color: var(--accent-lime);
}

/* Cards */
.nd-card {
  background: var(--bg-card);
  border-radius: 18px;
  border: 1px solid var(--border-color);
  padding: 22px;
  box-shadow: var(--shadow-card);
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.nd-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 12px;
}

.nd-card-header h2 {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  color: var(--text-main);
}

.nd-card-subtitle {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

.nd-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  font-size: 11px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  line-height: 1;
  transition: all 0.18s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.nd-pill-btn:hover {
  opacity: 0.92;
  transform: translateY(-1px);
}

.nd-pill-btn:active {
  transform: translateY(0);
}

/* Skeleton Shimmer Loading */
.nd-skeleton {
  display: inline-block;
  background: linear-gradient(
    90deg,
    var(--border-subtle) 0%,
    var(--bg-card-subtle) 50%,
    var(--border-subtle) 100%
  );
  background-size: 200% 100%;
  animation: nd-shimmer 1.5s infinite ease-in-out;
  border-radius: 6px;
  vertical-align: middle;
}

@keyframes nd-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* Tab Panes & Vertical Rhythm */
.nd-tab-pane {
  display: flex;
  flex-direction: column;
  gap: 22px; /* Clean, balanced vertical rhythm */
}

/* Progress Banner (Clean Editorial Redesign) */
.nd-progress-banner {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: var(--shadow-card);
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.nd-banner-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
}

.nd-banner-title-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.nd-banner-kicker {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--accent-lime);
  text-transform: uppercase;
}

.nd-banner-heading {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  color: var(--text-main);
  letter-spacing: -0.015em;
}

.nd-banner-description {
  font-size: 12.5px;
  color: var(--text-muted);
  margin: 2px 0 0 0;
  line-height: 1.45;
}

.nd-banner-metric {
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  flex-shrink: 0;
}

.nd-metric-val {
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  color: var(--accent-violet);
  letter-spacing: -0.03em;
}

.nd-metric-lbl {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
  margin-top: 4px;
}

.nd-banner-track {
  height: 6px;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-subtle);
  border-radius: 9999px;
  overflow: hidden;
  position: relative;
}

.nd-banner-fill {
  height: 100%;
  background: var(--progress-fill);
  border-radius: 9999px;
  box-shadow: var(--progress-glow);
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

/* Stats Grid */
.nd-stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

@media (max-width: 1024px) {
  .nd-stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .nd-stats-grid {
    grid-template-columns: 1fr;
  }
}

.nd-stat-card {
  background: var(--bg-card);
  border-radius: 14px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid var(--border-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.nd-stat-card:hover {
  border-color: rgba(99, 102, 241, 0.35);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
}

.dark .nd-stat-card:hover,
:root[data-theme="dark"] .nd-stat-card:hover {
  border-color: rgba(167, 139, 250, 0.35);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
}

.nd-stat-1,
.nd-stat-2,
.nd-stat-3,
.nd-stat-4 {
  background: var(--bg-card);
}

.nd-stat-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.nd-stat-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  letter-spacing: 0.01em;
}

.nd-stat-dot {
  display: none;
}

.nd-stat-val {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.1;
  margin-top: 2px;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

.nd-stat-card small {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
  opacity: 0.85;
}

/* Two Column Grid */
.nd-grid-2col {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 24px;
}

.nd-range-blocks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 6px;
}

.nd-range-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-subtle);
}

.nd-range-info strong {
  font-size: 12px;
  display: block;
  color: var(--text-main);
}

.nd-range-info span {
  font-size: 10px;
  color: var(--text-muted);
}

.nd-range-bar-box {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 140px;
}

.nd-range-bar-track {
  flex: 1;
  height: 6px;
  background: var(--border-color);
  border-radius: 10px;
  overflow: hidden;
}

.nd-range-bar-fill {
  height: 100%;
  background: var(--accent-lime);
  border-radius: 10px;
}

.nd-range-pct {
  font-size: 11px;
  font-weight: 600;
  width: 32px;
  text-align: right;
  color: var(--text-main);
}

.nd-guideline-box {
  margin-top: 14px;
  padding: 10px 12px;
  background: var(--guideline-bg);
  border: 1px solid var(--guideline-border);
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--guideline-text);
}

.nd-guideline-icon {
  color: var(--guideline-text);
}

/* Table Card */
.nd-table-wrap {
  overflow-x: auto;
}

.nd-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  color: var(--text-main);
}

.nd-table th {
  text-align: left;
  padding: 10px 14px;
  font-weight: 600;
  color: var(--text-muted);
  font-size: 11px;
  border-bottom: 1px solid var(--border-color);
  white-space: nowrap;
}

.nd-table th.text-center,
.nd-table td.text-center {
  text-align: center;
}

.nd-table th.text-right,
.nd-table td.text-right {
  text-align: right;
}

.nd-table td {
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.nd-table tr:hover td {
  background: var(--bg-card-subtle);
}

.nd-user-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nd-user-cell > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nd-user-cell strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-main);
  line-height: 1.25;
}

.nd-user-cell small {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.2;
}

.nd-range-tag {
  display: inline-block;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
}

.nd-tbl-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 110px;
}

.nd-tbl-track {
  flex: 1;
  height: 6px;
  background: var(--border-color);
  border-radius: 6px;
  overflow: hidden;
}

.nd-tbl-fill {
  height: 100%;
  background: var(--accent-lime);
  border-radius: 6px;
}

.nd-tbl-pct {
  font-size: 10px;
  font-weight: 600;
  width: 30px;
  color: var(--text-main);
}

.nd-text-highlight {
  color: var(--accent-lime);
}
.nd-root.light-theme .nd-text-highlight {
  color: #4D7C0F;
}

.nd-text-muted {
  color: var(--text-muted);
}

.nd-status-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
  text-transform: capitalize;
}

.nd-status-badge.is-completed {
  color: var(--tag-unique-text);
}

.nd-status-badge.is-in_progress {
  color: var(--stat-dot-3);
}

.nd-status-badge.is-not_started {
  color: var(--text-muted);
}

.nd-action-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

/* Filter Bar */
.nd-filter-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 18px;
  margin-bottom: 4px;
}

.nd-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  padding: 7px 12px;
  border-radius: 10px;
  width: 320px;
}

.nd-search-box input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 12px;
  width: 100%;
  color: var(--text-main);
}

.nd-filter-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.nd-filter-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}

.nd-filter-chip {
  padding: 5px 11px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.nd-filter-chip:hover {
  color: var(--text-main);
  border-color: var(--text-muted);
}

.nd-filter-chip.is-active {
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  border-color: var(--accent-lime);
  font-weight: 600;
}

/* Modals */
.nd-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
  z-index: 999;
  display: grid;
  place-items: center;
  padding: 16px;
}

.nd-modal-box {
  background: var(--bg-card);
  color: var(--text-main);
  width: 100%;
  max-width: 520px;
  border-radius: 20px;
  border: 1px solid var(--border-color);
  box-shadow: 0 24px 60px rgba(0,0,0,0.3);
  overflow: hidden;
  animation: ndModalIn 0.2s ease-out;
}

.nd-modal-wide {
  max-width: 680px;
}

.nd-modal-sm {
  max-width: 420px;
}

@keyframes ndModalIn {
  from { opacity: 0; transform: translateY(12px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.nd-modal-header {
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.nd-modal-header h2 {
  font-size: 17px;
  font-weight: 700;
  margin: 0;
  color: var(--text-main);
}

.nd-modal-header p {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.nd-modal-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 4px;
}
.nd-modal-close:hover {
  color: var(--text-main);
}

.nd-modal-form {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.nd-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.nd-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.nd-form-group label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.nd-form-group input, .nd-form-group select, .nd-form-group textarea {
  border: 1px solid var(--border-color);
  background: var(--bg-card-subtle);
  border-radius: 9px;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--text-main);
  outline: none;
  font-family: inherit;
}

.nd-form-group input:focus, .nd-form-group select:focus, .nd-form-group textarea:focus {
  border-color: var(--accent-lime);
}

.nd-preview-box {
  background: var(--bg-card-subtle);
  border: 1px dashed var(--border-color);
  border-radius: 10px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-main);
}

.nd-form-group input.has-conflict {
  border-color: rgba(239, 68, 68, 0.6) !important;
  background: rgba(239, 68, 68, 0.04);
}

.nd-form-group input.has-conflict:focus {
  border-color: #EF4444 !important;
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.25);
}

.nd-conflict-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.22);
  color: #F87171;
  font-size: 12px;
  line-height: 1.4;
  animation: ndModalIn 0.15s ease-out;
}

.nd-conflict-notice svg {
  flex-shrink: 0;
  color: #EF4444;
}

.nd-conflict-notice strong {
  color: #FCA5A5;
  font-weight: 600;
}

.nd-root.light-theme .nd-conflict-notice {
  background: #FEF2F2;
  border-color: #FECACA;
  color: #DC2626;
}

.nd-root.light-theme .nd-conflict-notice strong {
  color: #991B1B;
}

.nd-root.light-theme .nd-conflict-notice svg {
  color: #DC2626;
}

.nd-jsonl-preview {
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  overflow: hidden;
}

.nd-jsonl-bar {
  background: var(--border-color);
  padding: 8px 12px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-main);
}

.nd-tag-green {
  color: var(--accent-lime);
  font-weight: 600;
}
.nd-root.light-theme .nd-tag-green {
  color: #15803D;
}

.nd-jsonl-code {
  padding: 12px;
  color: var(--accent-lime);
  font-family: monospace;
  font-size: 11px;
  line-height: 1.6;
  max-height: 160px;
  overflow-y: auto;
  margin: 0;
  background: var(--bg-card);
}
.nd-root.light-theme .nd-jsonl-code {
  color: #15803D;
}

.nd-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--border-color);
  margin-top: 4px;
}

/* Delete Dialog (Theme-aligned with project dark/lime design system) */
.dialog {
  width: 100%;
  max-width: 420px;
  padding: 34px 28px 28px;
  background: var(--bg-card);
  border-radius: 24px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06);
  text-align: center;
  border: 1px solid var(--border-color);
  animation: ndModalIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
  margin: auto;
}

.nd-root.light-theme .dialog {
  background: #ffffff;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04);
  border: 1px solid var(--border-color);
}

.dialog__icon-wrapper {
  width: 60px;
  height: 60px;
  margin: 0 auto 16px;
  border-radius: 18px;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.22);
  box-shadow: 0 4px 16px rgba(239, 68, 68, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #EF4444;
}

.dialog__icon-wrapper svg {
  fill: none;
  stroke: #EF4444;
}

.dialog__title {
  margin: 0 0 10px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text-main);
  line-height: 1.25;
}

.dialog__text {
  margin: 0 auto 26px;
  max-width: 320px;
  font-size: 15px;
  line-height: 1.55;
  color: var(--text-muted);
}

.dialog__text strong {
  color: var(--text-main);
  font-weight: 600;
}

.dialog__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.dialog .btn {
  padding: 14px 0;
  border: none;
  border-radius: 12px;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  line-height: 1;
}

.dialog .btn:focus-visible {
  outline: 2px solid rgba(239, 68, 68, 0.4);
  outline-offset: 2px;
}

.dialog .btn--cancel {
  background: var(--bg-card-subtle);
  color: var(--text-main);
  border: 1px solid var(--border-color);
}

.dialog .btn--cancel:hover {
  background: var(--border-color);
  border-color: var(--text-muted);
}

.nd-root.light-theme .dialog .btn--cancel {
  background: #F3F4F6;
  color: #1F2937;
  border: 1px solid #E5E7EB;
}

.nd-root.light-theme .dialog .btn--cancel:hover {
  background: #E5E7EB;
}

.dialog .btn--delete {
  background: linear-gradient(180deg, #EF4444 0%, #DC2626 100%);
  color: #FFFFFF;
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 4px 14px rgba(239, 68, 68, 0.35);
}

.dialog .btn--delete:hover {
  background: linear-gradient(180deg, #DC2626 0%, #B91C1C 100%);
  box-shadow: 0 6px 20px rgba(239, 68, 68, 0.5);
  transform: translateY(-1px);
}

.dialog .btn--delete:active {
  transform: translateY(0);
}

.dialog .btn:disabled {
  opacity: 0.55;
  cursor: not-allowed !important;
  pointer-events: none !important;
  transform: none !important;
  box-shadow: none !important;
}

.nd-spinner {
  animation: ndSpin 0.8s linear infinite;
}

@keyframes ndSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* Badges & Tags */
.nd-avatar {
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  font-weight: 700;
  color: var(--avatar-text);
  background: var(--avatar-bg);
  flex: none;
  border: 1px solid var(--border-color);
}

.nd-range-pill {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-main);
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
  box-shadow: none !important;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.nd-tag-overlap {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #F59E0B;
  font-size: 12px;
  font-weight: 500;
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
  box-shadow: none !important;
}

.nd-tag-unique {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--accent-lime);
  font-size: 12px;
  font-weight: 500;
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
  box-shadow: none !important;
}

.nd-tag-unique svg {
  color: var(--accent-lime);
  flex-shrink: 0;
}

.nd-root.light-theme .nd-tag-unique,
.nd-root.light-theme .nd-tag-unique svg {
  color: #16A34A;
}

/* Range Overview Status Bar */
.nd-range-overview-bar {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 2px;
}

.nd-range-overview-left {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
  flex: 1;
}

.nd-range-overview-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nd-range-overview-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}

.nd-range-overview-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-main);
  letter-spacing: -0.01em;
}

.nd-range-overview-sub {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--text-muted);
}

.nd-range-overview-divider {
  width: 1px;
  height: 28px;
  background: var(--border-color);
}

.nd-range-progress-wrap {
  min-width: 150px;
  max-width: 220px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.nd-range-progress-track {
  width: 100%;
  height: 4px;
  background: var(--border-color);
  border-radius: 99px;
  overflow: hidden;
}

.nd-range-progress-fill {
  height: 100%;
  background: var(--accent-lime);
  border-radius: 99px;
  transition: width 0.3s ease;
}

.nd-root.light-theme .nd-range-progress-fill {
  background: #16A34A;
}

.nd-range-assign-btn {
  padding: 8px 14px;
  font-size: 12.5px;
  border-radius: 8px;
  white-space: nowrap;
}

/* Responsiveness */
@media (max-width: 1024px) {
  .nd-root {
    position: static;
    height: auto;
    max-height: none;
    overflow-y: auto;
  }
  .nd-shell {
    flex-direction: column;
    height: auto;
    max-height: none;
    overflow: visible;
  }
  .nd-sidebar {
    width: 100%;
    height: auto;
    max-height: none;
    overflow: visible;
    border-right: none;
    border-bottom: 1px solid var(--border-color);
    padding: 16px 20px;
  }
  .nd-sidebar-quick {
    display: none;
  }
  .nd-content-area {
    height: auto;
    max-height: none;
    overflow: visible;
    padding: 24px 20px;
    gap: 24px;
  }
  .nd-grid-2col {
    grid-template-columns: 1fr;
  }
  .nd-banner-stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .nd-stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .nd-stats-grid {
    grid-template-columns: 1fr;
  }
  .nd-banner-stats-grid {
    grid-template-columns: 1fr;
  }
  .nd-topbar {
    flex-direction: column;
    align-items: flex-start;
    padding-right: 0;
  }
  .nd-topbar-actions {
    flex-wrap: wrap;
    width: 100%;
  }
}
`;
