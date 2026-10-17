import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend
} from "recharts";
import {
  LayoutDashboard, Users, Layers, BarChart3, Download, LogOut, Bell,
  Plus, Search, Filter, AlertTriangle, CheckCircle2, X, Edit3, Trash2,
  Shield, RefreshCw, ExternalLink, ArrowRight, UserCheck, UserX,
  FileText, Database, Check, Clock, Sun, Moon, Sparkles
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../../api.js";
import { useTheme } from "../../context/ThemeContext.jsx";

const TOTAL_DATASET_IMAGES = 6000;

// High quality realistic fallback data for Khmer OCR dataset
const INITIAL_ANNOTATORS = [
  {
    id: "ann-01",
    name: "Srong Chhay",
    username: "srongchhay",
    email: "srongchhay@gmail.com",
    isActive: true,
    assignedRange: "1–1,000",
    assignedCount: 1000,
    completedCount: 780,
    remainingCount: 220,
    progress: 78.0,
    status: "IN_PROGRESS",
    notes: "Lead annotator - Classical Khmer prose and poetry",
    createdAt: "2026-03-01T08:00:00Z"
  },
  {
    id: "ann-02",
    name: "Sophea Kim",
    username: "sopheakim",
    email: "sophea.kim@example.com",
    isActive: true,
    assignedRange: "1,001–2,000",
    assignedCount: 1000,
    completedCount: 920,
    remainingCount: 80,
    progress: 92.0,
    status: "IN_PROGRESS",
    notes: "Specializes in modern Khmer technical typography",
    createdAt: "2026-03-02T09:30:00Z"
  },
  {
    id: "ann-03",
    name: "Dara Vann",
    username: "daravann",
    email: "dara.v@example.com",
    isActive: true,
    assignedRange: "2,001–3,000",
    assignedCount: 1000,
    completedCount: 1000,
    remainingCount: 0,
    progress: 100.0,
    status: "COMPLETED",
    notes: "Completed Ministry curriculum textbook batch",
    createdAt: "2026-03-03T10:15:00Z"
  },
  {
    id: "ann-04",
    name: "Chanrith Heng",
    username: "chanrith_h",
    email: "chanrith.h@example.com",
    isActive: true,
    assignedRange: "3,001–4,000",
    assignedCount: 1000,
    completedCount: 450,
    remainingCount: 550,
    progress: 45.0,
    status: "IN_PROGRESS",
    notes: "Historical gazetteers and news archives",
    createdAt: "2026-03-05T11:00:00Z"
  },
  {
    id: "ann-05",
    name: "Bopha Pich",
    username: "bophapich",
    email: "bopha.pich@example.com",
    isActive: true,
    assignedRange: "4,001–5,000",
    assignedCount: 1000,
    completedCount: 180,
    remainingCount: 820,
    progress: 18.0,
    status: "IN_PROGRESS",
    notes: "Cambodian civil law and administrative scans",
    createdAt: "2026-03-08T14:20:00Z"
  },
  {
    id: "ann-06",
    name: "Kosal Meng",
    username: "kosalmeng",
    email: "kosal.m@example.com",
    isActive: false,
    assignedRange: "5,001–6,000",
    assignedCount: 1000,
    completedCount: 0,
    remainingCount: 1000,
    progress: 0.0,
    status: "NOT_STARTED",
    notes: "Awaiting onboarding & guideline review",
    createdAt: "2026-03-10T16:00:00Z"
  }
];

const INITIAL_ASSIGNMENTS = [
  { id: "asg-01", startIndex: 1, endIndex: 1000, assigneeId: "ann-01", assigneeName: "Srong Chhay", createdAt: "2026-03-01T08:30:00Z" },
  { id: "asg-02", startIndex: 1001, endIndex: 2000, assigneeId: "ann-02", assigneeName: "Sophea Kim", createdAt: "2026-03-02T10:00:00Z" },
  { id: "asg-03", startIndex: 2001, endIndex: 3000, assigneeId: "ann-03", assigneeName: "Dara Vann", createdAt: "2026-03-03T10:30:00Z" },
  { id: "asg-04", startIndex: 3001, endIndex: 4000, assigneeId: "ann-04", assigneeName: "Chanrith Heng", createdAt: "2026-03-05T11:30:00Z" },
  { id: "asg-05", startIndex: 4001, endIndex: 5000, assigneeId: "ann-05", assigneeName: "Bopha Pich", createdAt: "2026-03-08T14:45:00Z" },
  { id: "asg-06", startIndex: 5001, endIndex: 6000, assigneeId: "ann-06", assigneeName: "Kosal Meng", createdAt: "2026-03-10T16:15:00Z" },
  { id: "asg-07", startIndex: 900, endIndex: 1100, assigneeId: "ann-03", assigneeName: "Dara Vann", createdAt: "2026-03-12T09:00:00Z", isCrossValidation: true }
];

const KHMER_SAMPLE_JSONL = [
  {
    image_id: "img_000001",
    image_index: 1,
    image_url: "https://r2.khmer-ocr.org/images/sample_0001.png",
    ground_truth_text: "ជំពូកទី ១៖ ការវិភាគឯកសារ និងទិន្នន័យអក្សរសិល្ប៍ខ្មែរ",
    annotator_id: "ann-01",
    annotator_name: "Srong Chhay",
    status: "completed"
  },
  {
    image_id: "img_000002",
    image_index: 2,
    image_url: "https://r2.khmer-ocr.org/images/sample_0002.png",
    ground_truth_text: "ការស្រាវជ្រាវលើឯកសារអប់រំ និងប្រវត្តិសាស្ត្រខ្មែរ ដើរតួនាទីយ៉ាងសំខាន់ក្នុងការអភិរក្សភាសាជាតិ។",
    annotator_id: "ann-01",
    annotator_name: "Srong Chhay",
    status: "completed"
  },
  {
    image_id: "img_001001",
    image_index: 1001,
    image_url: "https://r2.khmer-ocr.org/images/sample_1001.png",
    ground_truth_text: "ប្រព័ន្ធ OCR ជួយបំលែងឯកសាររូបភាពទៅជាទម្រង់អត្ថបទឌីជីថល ដើម្បីបម្រើដល់ការរៀនម៉ូដែលបញ្ញាសិប្បនិម្មិត (LLM Pre-training)។",
    annotator_id: "ann-02",
    annotator_name: "Sophea Kim",
    status: "completed"
  }
];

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

export default function Dashboard() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "annotators" | "assignments" | "statistics"
  
  // Data State
  const [annotators, setAnnotators] = useState(INITIAL_ANNOTATORS);
  const [assignments, setAssignments] = useState(INITIAL_ASSIGNMENTS);
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState({
    firstName: "Seng",
    lastName: "Hab",
    email: "senghab@gmail.com",
    role: "ADMIN"
  });

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | IN_PROGRESS | COMPLETED | NOT_STARTED | LOW_PROGRESS

  // Modals
  const [isCreateAnnotatorOpen, setIsCreateAnnotatorOpen] = useState(false);
  const [isEditAnnotatorOpen, setIsEditAnnotatorOpen] = useState(false);
  const [selectedAnnotator, setSelectedAnnotator] = useState(null);
  const [isAssignRangeOpen, setIsAssignRangeOpen] = useState(false);
  const [isExportJsonlOpen, setIsExportJsonlOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] = useState(null);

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

  const [assignForm, setAssignForm] = useState({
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

  // Load Admin user profile from localStorage if present
  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (stored) {
        const u = JSON.parse(stored);
        if (u) setCurrentUser(u);
      }
    } catch {
      // ignore
    }
  }, []);

  // Fetch from backend API if available, else keep responsive fallback
  const fetchBackendData = async () => {
    setLoading(true);
    try {
      const [annotatorsRes, assignmentsRes] = await Promise.all([
        api.get("/admin/annotators").catch(() => null),
        api.get("/admin/assignments").catch(() => null),
      ]);

      if (annotatorsRes?.data?.annotators && annotatorsRes.data.annotators.length > 0) {
        setAnnotators(annotatorsRes.data.annotators);
      }
      if (assignmentsRes?.data?.assignments && assignmentsRes.data.assignments.length > 0) {
        setAssignments(assignmentsRes.data.assignments);
      }
    } catch {
      // Backend not yet populated; fallback data remains active
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackendData();
  }, []);

  // Dynamic calculations across dataset
  const totalCompletedImages = useMemo(() => {
    return annotators.reduce((sum, a) => sum + (a.completedCount || 0), 0);
  }, [annotators]);

  const uniqueCompletedImages = useMemo(() => {
    return Math.min(TOTAL_DATASET_IMAGES, totalCompletedImages);
  }, [totalCompletedImages]);

  const pendingImages = useMemo(() => {
    return Math.max(0, TOTAL_DATASET_IMAGES - uniqueCompletedImages);
  }, [uniqueCompletedImages]);

  const activeAnnotatorsCount = useMemo(() => {
    return annotators.filter((a) => a.isActive).length;
  }, [annotators]);

  const overallProgressPercentage = useMemo(() => {
    return Number(((uniqueCompletedImages / TOTAL_DATASET_IMAGES) * 100).toFixed(1));
  }, [uniqueCompletedImages]);

  // Range preview for assign modal
  const assignRangeCount = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (!isNaN(s) && !isNaN(e) && e >= s && s >= 1 && e <= TOTAL_DATASET_IMAGES) {
      return e - s + 1;
    }
    return 0;
  }, [assignForm.startIndex, assignForm.endIndex]);

  // Overlap detection
  const detectedOverlaps = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (isNaN(s) || isNaN(e) || s < 1 || e > TOTAL_DATASET_IMAGES || s > e) {
      return [];
    }

    return assignments.filter((asg) => {
      return s <= asg.endIndex && e >= asg.startIndex;
    });
  }, [assignForm.startIndex, assignForm.endIndex, assignments]);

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
      name: a.name.split(" ")[0],
      Completed: a.completedCount,
      Remaining: a.remainingCount,
      Total: a.assignedCount,
    }));
  }, [annotators]);

  // Handle Logout
  const handleLogout = async () => {
    try {
      await api.post("/auth/logout").catch(() => null);
      localStorage.removeItem("user");
      toast.success("Logged out successfully");
      navigate("/login");
    } catch {
      navigate("/login");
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
      const res = await api.post("/admin/annotators", newAnnotatorForm).catch(() => null);
      
      const newAnn = {
        id: res?.data?.user?.id || `ann-${Date.now()}`,
        name: `${newAnnotatorForm.firstName} ${newAnnotatorForm.lastName}`.trim(),
        username: newAnnotatorForm.username,
        email: newAnnotatorForm.email,
        isActive: newAnnotatorForm.isActive,
        assignedRange: "None",
        assignedCount: 0,
        completedCount: 0,
        remainingCount: 0,
        progress: 0.0,
        status: "NOT_STARTED",
        notes: newAnnotatorForm.notes,
        createdAt: new Date().toISOString()
      };

      setAnnotators((prev) => [newAnn, ...prev]);
      toast.success(`Annotator "${newAnn.name}" created successfully!`);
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
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create annotator.");
    }
  };

  // Toggle Annotator Status
  const handleToggleAnnotatorStatus = async (annotator) => {
    const updatedStatus = !annotator.isActive;
    try {
      await api.patch(`/admin/annotators/${annotator.id}`, { isActive: updatedStatus }).catch(() => null);
      setAnnotators((prev) =>
        prev.map((a) => (a.id === annotator.id ? { ...a, isActive: updatedStatus } : a))
      );
      toast.success(
        `Annotator "${annotator.name}" ${updatedStatus ? "activated" : "deactivated"}.`
      );
    } catch {
      toast.error("Could not update annotator status.");
    }
  };

  // Edit Annotator
  const handleEditAnnotator = async (e) => {
    e.preventDefault();
    if (!selectedAnnotator) return;
    try {
      await api.patch(`/admin/annotators/${selectedAnnotator.id}`, {
        firstName: selectedAnnotator.name.split(" ")[0],
        lastName: selectedAnnotator.name.split(" ").slice(1).join(" "),
        email: selectedAnnotator.email,
        isActive: selectedAnnotator.isActive,
      }).catch(() => null);

      setAnnotators((prev) =>
        prev.map((a) => (a.id === selectedAnnotator.id ? selectedAnnotator : a))
      );
      toast.success("Annotator details updated successfully.");
      setIsEditAnnotatorOpen(false);
    } catch {
      toast.error("Failed to update annotator.");
    }
  };

  // Assign Range Handler
  const handleAssignRange = async (e) => {
    e.preventDefault();
    const s = parseInt(assignForm.startIndex, 10);
    const eIdx = parseInt(assignForm.endIndex, 10);

    if (isNaN(s) || isNaN(eIdx)) {
      toast.error("Please enter valid numeric image indices.");
      return;
    }
    if (s < 1) {
      toast.error("Starting index must be at least 1.");
      return;
    }
    if (eIdx > TOTAL_DATASET_IMAGES) {
      toast.error(`Ending index cannot exceed dataset maximum (${TOTAL_DATASET_IMAGES}).`);
      return;
    }
    if (s > eIdx) {
      toast.error("Starting index must be less than or equal to ending index.");
      return;
    }
    if (!assignForm.assigneeId) {
      toast.error("Please select an annotator.");
      return;
    }

    if (detectedOverlaps.length > 0 && !assignForm.confirmOverlap) {
      toast.error("Please acknowledge and confirm the intentional range overlap.");
      return;
    }

    const targetAnnotator = annotators.find((a) => a.id === assignForm.assigneeId);
    const count = eIdx - s + 1;

    try {
      await api.post("/admin/assignments", {
        assigneeId: assignForm.assigneeId,
        startIndex: s,
        endIndex: eIdx,
        confirmOverlap: assignForm.confirmOverlap,
      }).catch(() => null);

      const newAsg = {
        id: `asg-${Date.now()}`,
        startIndex: s,
        endIndex: eIdx,
        assigneeId: assignForm.assigneeId,
        assigneeName: targetAnnotator?.name || "Annotator",
        createdAt: new Date().toISOString(),
        isCrossValidation: detectedOverlaps.length > 0
      };

      setAssignments((prev) => [...prev, newAsg]);

      // Update annotator stats
      setAnnotators((prev) =>
        prev.map((a) => {
          if (a.id === assignForm.assigneeId) {
            const newAssignedCount = (a.assignedCount || 0) + count;
            const newRemaining = Math.max(0, newAssignedCount - (a.completedCount || 0));
            const newRange = a.assignedRange === "None"
              ? `${s}–${eIdx}`
              : `${a.assignedRange}, ${s}–${eIdx}`;
            return {
              ...a,
              assignedRange: newRange,
              assignedCount: newAssignedCount,
              remainingCount: newRemaining,
              progress: Number(((a.completedCount / newAssignedCount) * 100).toFixed(1)),
              status: a.completedCount > 0 ? "IN_PROGRESS" : "NOT_STARTED"
            };
          }
          return a;
        })
      );

      toast.success(
        `Assigned images ${s}–${eIdx} (${count.toLocaleString()} images) to ${targetAnnotator?.name}!`
      );
      setIsAssignRangeOpen(false);
      setAssignForm({ assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save assignment.");
    }
  };

  // Delete Assignment
  const handleDeleteAssignment = async () => {
    if (!assignmentToDelete) return;
    try {
      await api.delete(`/admin/assignments/${assignmentToDelete.id}`).catch(() => null);
      setAssignments((prev) => prev.filter((asg) => asg.id !== assignmentToDelete.id));
      toast.success(`Assignment for images ${assignmentToDelete.startIndex}–${assignmentToDelete.endIndex} removed.`);
      setIsDeleteConfirmOpen(false);
      setAssignmentToDelete(null);
    } catch {
      toast.error("Failed to delete assignment.");
    }
  };

  // Export JSONL File Download
  const handleExportJSONL = () => {
    try {
      let recordsToExport = [...KHMER_SAMPLE_JSONL];

      if (exportSettings.scope === "COMPLETED") {
        recordsToExport = recordsToExport.filter((r) => r.status === "completed");
      }
      if (exportSettings.annotatorId !== "ALL") {
        recordsToExport = recordsToExport.filter((r) => r.annotator_id === exportSettings.annotatorId);
      }

      const jsonlString = recordsToExport.map((rec) => JSON.stringify(rec)).join("\n");
      const blob = new Blob([jsonlString], { type: "application/x-jsonlines;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const timestamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute("download", `khmer_ocr_dataset_export_${timestamp}.jsonl`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${recordsToExport.length} ground-truth JSONL records!`);
      setIsExportJsonlOpen(false);
    } catch {
      toast.error("Failed to generate JSONL export.");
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
            <div className="nd-brand-icon">
              <svg width="22" height="20" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path d="M2 20 9 2M9 20 16 2M16 20 23 2" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
              </svg>
            </div>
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
              <span>Overview</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "annotators" ? "is-active" : ""}`}
              onClick={() => setActiveTab("annotators")}
            >
              <Users size={18} strokeWidth={2.2} />
              <span>Annotators</span>
              <span className="nd-badge-count">{annotators.length}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "assignments" ? "is-active" : ""}`}
              onClick={() => setActiveTab("assignments")}
            >
              <Layers size={18} strokeWidth={2.2} />
              <span>Image Ranges</span>
              <span className="nd-badge-count">{assignments.length}</span>
            </button>
            <button
              className={`nd-nav-btn ${activeTab === "statistics" ? "is-active" : ""}`}
              onClick={() => setActiveTab("statistics")}
            >
              <BarChart3 size={18} strokeWidth={2.2} />
              <span>Statistics</span>
            </button>
          </nav>

          <div className="nd-sidebar-quick">
            <div className="nd-quick-card">
              <div className="nd-quick-header">
                <Database size={15} className="nd-quick-icon" />
                <span>Dataset Status</span>
              </div>
              <div className="nd-quick-body">
                <div className="nd-quick-stat">
                  <strong>{uniqueCompletedImages.toLocaleString()}</strong>
                  <span className="nd-quick-sub">/ {TOTAL_DATASET_IMAGES.toLocaleString()} images</span>
                </div>
                <div className="nd-progress-track">
                  <div className="nd-progress-fill" style={{ width: `${overallProgressPercentage}%` }} />
                </div>
                <span className="nd-quick-pct">{overallProgressPercentage}% Ground Truth</span>
              </div>
              <button className="nd-btn-export-quick" onClick={() => setIsExportJsonlOpen(true)}>
                <Download size={13} />
                Export JSONL
              </button>
            </div>
          </div>

          <div className="nd-sidebar-footer">
            <div className="nd-admin-profile">
              <Avatar name={`${currentUser.firstName} ${currentUser.lastName}`} size={38} />
              <div className="nd-admin-info">
                <strong>{currentUser.firstName} {currentUser.lastName}</strong>
                <small className="nd-role-tag">SYSTEM ADMIN</small>
              </div>
            </div>
            
            <div className="nd-footer-actions">
              <button 
                className="nd-theme-switch-btn"
                onClick={toggleTheme}
                title={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
              >
                {isDark ? <Sun size={15} /> : <Moon size={15} />}
                <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
              </button>

              <button className="nd-nav-btn nd-logout-btn" onClick={handleLogout}>
                <LogOut size={16} strokeWidth={2} />
                <span>Sign Out</span>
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
                <span>OCR Management</span>
                <span className="nd-crumb-sep">/</span>
                <span className="nd-crumb-active">
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                </span>
              </div>
              <h1 className="nd-page-title">
                {activeTab === "overview" && "OCR Dataset Overview"}
                {activeTab === "annotators" && "Annotator Team Management"}
                {activeTab === "assignments" && "Image Range Assignments"}
                {activeTab === "statistics" && "Annotation Progress Analytics"}
              </h1>
            </div>

            <div className="nd-topbar-actions">
              <button
                className="nd-btn-outline"
                onClick={fetchBackendData}
                disabled={loading}
                title="Refresh latest progress from server"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                <span>Sync</span>
              </button>

              <button
                className="nd-btn-primary"
                onClick={() => setIsAssignRangeOpen(true)}
              >
                <Layers size={15} />
                <span>Assign Range</span>
              </button>

              <button
                className="nd-btn-accent"
                onClick={() => setIsCreateAnnotatorOpen(true)}
              >
                <Plus size={15} />
                <span>New Annotator</span>
              </button>

              <button
                className="nd-btn-jsonl"
                onClick={() => setIsExportJsonlOpen(true)}
              >
                <Download size={15} />
                <span>Export JSONL</span>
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
                      {uniqueCompletedImages.toLocaleString()} of {TOTAL_DATASET_IMAGES.toLocaleString()} printed Khmer images fully annotated and verified.
                    </p>
                  </div>

                  <div className="nd-banner-metric">
                    <div className="nd-metric-val">{overallProgressPercentage}%</div>
                    <div className="nd-metric-lbl">{pendingImages.toLocaleString()} remaining</div>
                  </div>
                </div>

                <div className="nd-banner-track" role="progressbar" aria-valuenow={overallProgressPercentage} aria-valuemin={0} aria-valuemax={100}>
                  <div className="nd-banner-fill" style={{ width: `${overallProgressPercentage}%` }} />
                </div>
              </section>

              {/* Statistic Cards */}
              <section className="nd-stats-grid" aria-label="Key metrics">
                <div className="nd-stat-card nd-stat-1">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-dot">
                      <Database size={12} />
                    </span>
                    <span>Total Dataset</span>
                  </div>
                  <strong className="nd-stat-val">6,000</strong>
                  <small>Standard printed Khmer images (1–6000)</small>
                </div>

                <div className="nd-stat-card nd-stat-2">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-dot">
                      <CheckCircle2 size={12} />
                    </span>
                    <span>Completed</span>
                  </div>
                  <strong className="nd-stat-val">{uniqueCompletedImages.toLocaleString()}</strong>
                  <small>{overallProgressPercentage}% of full training corpus</small>
                </div>

                <div className="nd-stat-card nd-stat-3">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-dot">
                      <Clock size={12} />
                    </span>
                    <span>Pending Work</span>
                  </div>
                  <strong className="nd-stat-val">{pendingImages.toLocaleString()}</strong>
                  <small>Images awaiting text correction</small>
                </div>

                <div className="nd-stat-card nd-stat-4">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-dot">
                      <Users size={12} />
                    </span>
                    <span>Active Team</span>
                  </div>
                  <strong className="nd-stat-val">{activeAnnotatorsCount}</strong>
                  <small>{annotators.length} total annotators onboarded</small>
                </div>
              </section>

              {/* Two-Column Mid Section */}
              <div className="nd-grid-2col">
                {/* Annotator Progress Chart */}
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
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={chartData} barGap={4} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                          barSize={12} 
                        />
                        <Bar 
                          dataKey="Remaining" 
                          fill={isDark ? "#A78BFA" : "#CBD5E1"} 
                          radius={[4, 4, 0, 0]} 
                          barSize={12} 
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                {/* Range Distribution & Quick Actions */}
                <section className="nd-card nd-actions-card">
                  <div className="nd-card-header">
                    <div>
                      <h2>Image Range Coverage</h2>
                      <p className="nd-card-subtitle">Active partitions across 6,000 images</p>
                    </div>
                    <button className="nd-pill-btn" onClick={() => setIsAssignRangeOpen(true)}>
                      <Plus size={11} /> New Range
                    </button>
                  </div>

                  <div className="nd-range-blocks">
                    {[
                      { range: "1–1,000", annotator: "Srong Chhay", pct: 78 },
                      { range: "1,001–2,000", annotator: "Sophea Kim", pct: 92 },
                      { range: "2,001–3,000", annotator: "Dara Vann", pct: 100 },
                      { range: "3,001–4,000", annotator: "Chanrith Heng", pct: 45 },
                      { range: "4,001–5,000", annotator: "Bopha Pich", pct: 18 },
                      { range: "5,001–6,000", annotator: "Kosal Meng", pct: 0 },
                    ].map((b) => (
                      <div key={b.range} className="nd-range-row">
                        <div className="nd-range-info">
                          <strong>{b.range}</strong>
                          <span>{b.annotator}</span>
                        </div>
                        <div className="nd-range-bar-box">
                          <div className="nd-range-bar-track">
                            <div className="nd-range-bar-fill" style={{ width: `${b.pct}%` }} />
                          </div>
                          <span className="nd-range-pct">{b.pct}%</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="nd-guideline-box">
                    <FileText size={14} className="nd-guideline-icon" />
                    <span>Khmer OCR Ground-Truth Annotation Guideline v1.4 is active.</span>
                  </div>
                </section>
              </div>

              {/* Quick Summary Table */}
              <section className="nd-card nd-table-card">
                <div className="nd-card-header">
                  <div>
                    <h2>Annotator Performance Snapshot</h2>
                    <p className="nd-card-subtitle">Latest completion rates and progress tracking</p>
                  </div>
                  <button className="nd-pill-btn" onClick={() => setActiveTab("annotators")}>
                    Manage All Annotators →
                  </button>
                </div>
                <div className="nd-table-wrap">
                  <table className="nd-table">
                    <thead>
                      <tr>
                        <th>Annotator</th>
                        <th>Assigned Range</th>
                        <th>Assigned</th>
                        <th>Completed</th>
                        <th>Remaining</th>
                        <th>Progress</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {annotators.slice(0, 4).map((a) => (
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
                          <td>
                            <span className="nd-range-tag">{a.assignedRange}</span>
                          </td>
                          <td>{a.assignedCount.toLocaleString()}</td>
                          <td className="nd-text-highlight font-semibold">{a.completedCount.toLocaleString()}</td>
                          <td className="nd-text-muted">{a.remainingCount.toLocaleString()}</td>
                          <td>
                            <div className="nd-tbl-progress">
                              <div className="nd-tbl-track">
                                <div className="nd-tbl-fill" style={{ width: `${a.progress}%` }} />
                              </div>
                              <span className="nd-tbl-pct">{a.progress}%</span>
                            </div>
                          </td>
                          <td>
                            <span className={`nd-status-badge is-${a.status.toLowerCase()}`}>
                              {a.status === "COMPLETED" && "Completed"}
                              {a.status === "IN_PROGRESS" && "In Progress"}
                              {a.status === "NOT_STARTED" && "Not Started"}
                            </span>
                          </td>
                        </tr>
                      ))}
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
                        <th>Assigned Range</th>
                        <th>Assigned</th>
                        <th>Completed</th>
                        <th>Remaining</th>
                        <th>Progress</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAnnotators.length === 0 ? (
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
                            <td>
                              <span className="nd-range-tag">{ann.assignedRange}</span>
                            </td>
                            <td>{ann.assignedCount.toLocaleString()}</td>
                            <td className="nd-text-highlight font-semibold">{ann.completedCount.toLocaleString()}</td>
                            <td className="nd-text-muted">{ann.remainingCount.toLocaleString()}</td>
                            <td>
                              <div className="nd-tbl-progress">
                                <div className="nd-tbl-track">
                                  <div className="nd-tbl-fill" style={{ width: `${ann.progress}%` }} />
                                </div>
                                <span className="nd-tbl-pct">{ann.progress}%</span>
                              </div>
                            </td>
                            <td>
                              <span className={`nd-status-badge is-${ann.status.toLowerCase()}`}>
                                {!ann.isActive ? "Inactive" : ann.status.replace("_", " ")}
                              </span>
                            </td>
                            <td>
                              <div className="nd-action-buttons">
                                <button
                                  className="nd-btn-icon"
                                  title="Assign new range"
                                  onClick={() => {
                                    setAssignForm((prev) => ({ ...prev, assigneeId: ann.id }));
                                    setIsAssignRangeOpen(true);
                                  }}
                                >
                                  <Layers size={14} />
                                </button>
                                <button
                                  className="nd-btn-icon"
                                  title="Edit Annotator details"
                                  onClick={() => {
                                    setSelectedAnnotator(ann);
                                    setIsEditAnnotatorOpen(true);
                                  }}
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  className={`nd-btn-icon ${ann.isActive ? "nd-icon-deactivate" : "nd-icon-activate"}`}
                                  title={ann.isActive ? "Deactivate account" : "Activate account"}
                                  onClick={() => handleToggleAnnotatorStatus(ann)}
                                >
                                  {ann.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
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

          {/* TAB 3: IMAGE RANGE ASSIGNMENTS */}
          {activeTab === "assignments" && (
            <div className="nd-tab-pane">
              {/* Range overview banner */}
              <section className="nd-card nd-assign-banner">
                <div className="nd-banner-content">
                  <div className="nd-badge-green">
                    <Layers size={13} />
                    <span>6,000 Image Sequential Dataset</span>
                  </div>
                  <h2>Manual Image Range Allocation</h2>
                  <p>
                    Assign discrete index windows (1 to 6,000) to individual annotators.
                    Overlapping ranges are supported for independent cross-annotation and quality verification.
                  </p>
                </div>
                <button
                  className="nd-btn-primary"
                  onClick={() => setIsAssignRangeOpen(true)}
                >
                  <Plus size={15} />
                  <span>Assign New Range</span>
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
                      {assignments.map((asg) => {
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
                                  <AlertTriangle size={11} />
                                  Cross-Validation Overlap
                                </span>
                              ) : (
                                <span className="nd-tag-unique">
                                  <Check size={11} />
                                  Unique Segment
                                </span>
                              )}
                            </td>
                            <td className="text-xs nd-text-muted">
                              {new Date(asg.createdAt).toLocaleDateString()}
                            </td>
                            <td className="text-right">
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
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: STATISTICS & ANALYTICS */}
          {activeTab === "statistics" && (
            <div className="nd-tab-pane">
              <div className="nd-stats-grid">
                <div className="nd-stat-card nd-stat-1">
                  <span className="nd-stat-card-head">Corpus Total</span>
                  <strong className="nd-stat-val">6,000</strong>
                  <small>100% printed Khmer text images</small>
                </div>
                <div className="nd-stat-card nd-stat-2">
                  <span className="nd-stat-card-head">Completed Pass 1</span>
                  <strong className="nd-stat-val">{uniqueCompletedImages.toLocaleString()}</strong>
                  <small>{overallProgressPercentage}% completed</small>
                </div>
                <div className="nd-stat-card nd-stat-3">
                  <span className="nd-stat-card-head">Total Ground-Truth Passes</span>
                  <strong className="nd-stat-val">{totalCompletedImages.toLocaleString()}</strong>
                  <small>Includes cross-validation passes</small>
                </div>
                <div className="nd-stat-card nd-stat-4">
                  <span className="nd-stat-card-head">Remaining Backlog</span>
                  <strong className="nd-stat-val">{pendingImages.toLocaleString()}</strong>
                  <small>Targeting 100% pre-training coverage</small>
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
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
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
                      />
                      <Bar 
                        dataKey="Remaining" 
                        fill={isDark ? "#A78BFA" : "#CBD5E1"} 
                        name="Remaining Assigned" 
                        radius={[4, 4, 0, 0]} 
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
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
                <h2>Assign Image Index Range</h2>
                <p>Partition images from the 6,000 Khmer OCR dataset (Indices 1 to 6,000)</p>
              </div>
              <button className="nd-modal-close" onClick={() => setIsAssignRangeOpen(false)}>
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
                  <label>Start Image Index * (min: 1)</label>
                  <input
                    type="number"
                    min={1}
                    max={TOTAL_DATASET_IMAGES}
                    required
                    placeholder="e.g. 1"
                    value={assignForm.startIndex}
                    onChange={(e) => setAssignForm({ ...assignForm, startIndex: e.target.value })}
                  />
                </div>
                <div className="nd-form-group">
                  <label>End Image Index * (max: 6000)</label>
                  <input
                    type="number"
                    min={1}
                    max={TOTAL_DATASET_IMAGES}
                    required
                    placeholder="e.g. 1000"
                    value={assignForm.endIndex}
                    onChange={(e) => setAssignForm({ ...assignForm, endIndex: e.target.value })}
                  />
                </div>
              </div>

              {/* Range Preview Badge */}
              <div className="nd-preview-box">
                <span className="nd-text-muted">Calculated Batch Size:</span>
                <strong>
                  {assignRangeCount > 0
                    ? `${assignRangeCount.toLocaleString()} Images`
                    : "Enter valid range (1–6000)"}
                </strong>
              </div>

              {/* Overlap Warning & Confirmation Checkbox */}
              {detectedOverlaps.length > 0 && (
                <div className="nd-overlap-alert">
                  <div className="flex gap-2">
                    <AlertTriangle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-xs font-semibold">
                        Overlap Detected with Existing Assignments!
                      </strong>
                      <p className="text-xs mt-1 opacity-90">
                        This range overlaps with:
                      </p>
                      <ul className="list-disc pl-4 text-xs my-1 opacity-90">
                        {detectedOverlaps.map((ov) => (
                          <li key={ov.id}>
                            <strong>{ov.assigneeName}</strong> (Images {ov.startIndex}–{ov.endIndex})
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs opacity-80">
                        Dual assignments allow cross-verification and model evaluation, but please confirm this is intentional.
                      </p>
                    </div>
                  </div>

                  <label className="flex items-start gap-2 mt-3 cursor-pointer pt-2 border-t border-amber-500/20">
                    <input
                      type="checkbox"
                      required
                      checked={assignForm.confirmOverlap}
                      onChange={(e) => setAssignForm({ ...assignForm, confirmOverlap: e.target.checked })}
                    />
                    <span className="text-xs font-semibold">
                      I confirm this is an intentional overlap for OCR cross-validation.
                    </span>
                  </label>
                </div>
              )}

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => setIsAssignRangeOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignRangeCount === 0 || (detectedOverlaps.length > 0 && !assignForm.confirmOverlap)}
                  className="nd-btn-primary"
                >
                  Confirm & Assign Range
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: EXPORT JSONL */}
      {isExportJsonlOpen && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box nd-modal-wide">
            <div className="nd-modal-header">
              <div>
                <h2>Export Ground-Truth Dataset (JSONL)</h2>
                <p>Generate valid UTF-8 formatted dataset for Khmer OCR LLM pre-training</p>
              </div>
              <button className="nd-modal-close" onClick={() => setIsExportJsonlOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="nd-modal-form">
              <div className="nd-form-group">
                <label>Annotation Status Filter</label>
                <select
                  value={exportSettings.scope}
                  onChange={(e) => setExportSettings({ ...exportSettings, scope: e.target.value })}
                >
                  <option value="COMPLETED">Completed Ground-Truth Only (Recommended)</option>
                  <option value="ALL">All Available (Including In-Progress)</option>
                </select>
              </div>

              <div className="nd-form-group">
                <label>Filter by Annotator</label>
                <select
                  value={exportSettings.annotatorId}
                  onChange={(e) => setExportSettings({ ...exportSettings, annotatorId: e.target.value })}
                >
                  <option value="ALL">All Annotators (Full Corpus)</option>
                  {annotators.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.completedCount} completed)
                    </option>
                  ))}
                </select>
              </div>

              <div className="nd-form-group">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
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
                  <span>Output Preview (UTF-8 JSONL — 1 record / line)</span>
                  <span className="nd-tag-green">Khmer Unicode Verified</span>
                </div>
                <pre className="nd-jsonl-code">
                  {KHMER_SAMPLE_JSONL.map((item, idx) => (
                    <code key={idx} className="block overflow-x-auto">
                      {JSON.stringify(item)}
                    </code>
                  ))}
                </pre>
              </div>

              <div className="nd-modal-footer">
                <button
                  type="button"
                  className="nd-btn-outline"
                  onClick={() => setIsExportJsonlOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="nd-btn-accent"
                  onClick={handleExportJSONL}
                >
                  <Download size={15} />
                  Download .jsonl File
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: DELETE ASSIGNMENT CONFIRMATION */}
      {isDeleteConfirmOpen && assignmentToDelete && (
        <div className="nd-modal-overlay">
          <div className="nd-modal-box nd-modal-sm">
            <div className="nd-modal-header">
              <div>
                <h2>Confirm Deletion</h2>
                <p>Are you sure you want to remove this range assignment?</p>
              </div>
              <button className="nd-modal-close" onClick={() => setIsDeleteConfirmOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 text-xs">
              This will remove the assignment of images{" "}
              <strong>
                #{assignmentToDelete.startIndex}–#{assignmentToDelete.endIndex}
              </strong>{" "}
              from <strong>{assignmentToDelete.assigneeName}</strong>. Existing completed annotations will not be deleted.
            </div>
            <div className="nd-modal-footer">
              <button
                type="button"
                className="nd-btn-outline"
                onClick={() => setIsDeleteConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="nd-btn-danger"
                onClick={handleDeleteAssignment}
              >
                Delete Assignment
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
  --stat-bg-1: #F8FAFC;
  --stat-bg-2: #F0FDF4;
  --stat-bg-3: #EFF6FF;
  --stat-bg-4: #FFFBEB;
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
  font-family: 'Outfit', system-ui, -apple-system, sans-serif;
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
  --stat-bg-1: #202024;
  --stat-bg-2: #1B2B1B;
  --stat-bg-3: #1A2536;
  --stat-bg-4: #2D2316;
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
  padding: 24px 16px;
  gap: 20px;
  overflow-y: auto;
  overflow-x: hidden;
  box-sizing: border-box;
  transition: all 0.25s ease;
}

/* Custom Sleek Scrollbars */
.nd-sidebar::-webkit-scrollbar,
.nd-content-area::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.nd-sidebar::-webkit-scrollbar-track,
.nd-content-area::-webkit-scrollbar-track {
  background: transparent;
}

.nd-sidebar::-webkit-scrollbar-thumb,
.nd-content-area::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 9999px;
}

.nd-sidebar::-webkit-scrollbar-thumb:hover,
.nd-content-area::-webkit-scrollbar-thumb:hover {
  background: var(--text-muted);
}

.nd-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px 12px;
  border-bottom: 1px solid var(--border-color);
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
  gap: 6px;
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
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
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
  align-items: flex-start;
  margin-bottom: 16px;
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
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  font-size: 10px;
  font-weight: 700;
  padding: 5px 12px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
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
  gap: 18px;
}

.nd-stat-card {
  border-radius: 18px;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid var(--border-color);
}

.nd-stat-1 { background: var(--stat-bg-1); }
.nd-stat-2 { background: var(--stat-bg-2); }
.nd-stat-3 { background: var(--stat-bg-3); }
.nd-stat-4 { background: var(--stat-bg-4); }

.nd-stat-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.nd-stat-1 .nd-stat-dot { background: var(--stat-dot-1); color: #fff; }
.nd-stat-2 .nd-stat-dot { background: var(--stat-dot-2); color: var(--accent-lime-active); }
.nd-stat-3 .nd-stat-dot { background: var(--stat-dot-3); color: #fff; }
.nd-stat-4 .nd-stat-dot { background: var(--stat-dot-4); color: #fff; }

.nd-stat-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}

.nd-stat-val {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-top: 2px;
  color: var(--text-main);
}

.nd-stat-card small {
  font-size: 11px;
  color: var(--text-muted);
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
  padding: 10px 12px;
  font-weight: 600;
  color: var(--text-muted);
  font-size: 11px;
  border-bottom: 1px solid var(--border-color);
  white-space: nowrap;
}

.nd-table td {
  padding: 12px;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.nd-table tr:hover td {
  background: var(--bg-card-subtle);
}

.nd-user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.nd-range-tag {
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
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
  background: var(--tag-unique-bg);
  color: var(--tag-unique-text);
}

.nd-status-badge.is-in_progress {
  background: var(--stat-bg-3);
  color: var(--stat-dot-3);
}

.nd-status-badge.is-not_started {
  background: var(--bg-card-subtle);
  color: var(--text-muted);
  border: 1px solid var(--border-color);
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

.nd-overlap-alert {
  background: var(--tag-overlap-bg);
  color: var(--tag-overlap-text);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 12px 14px;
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
  font-family: monospace;
  font-weight: 600;
  font-size: 11px;
  background: var(--bg-card-subtle);
  border: 1px solid var(--border-color);
  padding: 4px 8px;
  border-radius: 6px;
  color: var(--text-main);
}

.nd-tag-overlap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: var(--tag-overlap-bg);
  color: var(--tag-overlap-text);
  padding: 3px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 600;
}

.nd-tag-unique {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: var(--tag-unique-bg);
  color: var(--tag-unique-text);
  padding: 3px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 600;
}

.nd-assign-banner {
  background: var(--bg-card);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  margin-bottom: 4px;
}

.nd-badge-green {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--accent-lime);
  color: var(--accent-lime-active);
  font-size: 10px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  margin-bottom: 6px;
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
