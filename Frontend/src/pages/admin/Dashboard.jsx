import React, { useState, useEffect, useMemo, useRef } from "react";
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
import { socket } from "../../socket.js";
import { useTheme } from "../../context/ThemeContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useTranslation } from "react-i18next";
import LanguageToggle from "../../components/LanguageToggle.jsx";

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

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user: currentUser, logoutUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "annotators" | "assignments" | "statistics"

  // Data State - Connected to Database
  const [annotators, setAnnotators] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [overviewStats, setOverviewStats] = useState(null);
  const [loading, setLoading] = useState(false);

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

  // Fetch real data from backend API (with cache-busting to prevent stale 304 responses)
  const fetchBackendData = async () => {
    setLoading(true);
    try {
      const ts = Date.now();
      const [overviewRes, annotatorsRes, assignmentsRes] = await Promise.all([
        api.get("/admin/overview", { params: { _t: ts } }).catch((err) => {
          console.error("Failed to fetch /admin/overview:", err);
          return null;
        }),
        api.get("/admin/annotators", { params: { _t: ts } }).catch((err) => {
          console.error("Failed to fetch /admin/annotators:", err);
          return null;
        }),
        api.get("/admin/assignments", { params: { _t: ts } }).catch((err) => {
          console.error("Failed to fetch /admin/assignments:", err);
          return null;
        }),
      ]);

      if (overviewRes?.data) {
        setOverviewStats(overviewRes.data);
      }
      if (annotatorsRes?.data?.annotators) {
        setAnnotators(annotatorsRes.data.annotators);
      }
      if (assignmentsRes?.data?.assignments) {
        setAssignments(assignmentsRes.data.assignments);
      }
    } catch (err) {
      console.error("Error fetching live database data:", err);
      toast.error("Could not fetch latest data from database.");
    } finally {
      setLoading(false);
    }
  };

  // Real-time updates with debounce
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    fetchBackendData();

    const handleAnnotationSaved = (data) => {
      console.log("[Socket.IO] annotation_saved event received:", data);

      // 1. Immediately apply fresh stats from WebSocket payload (0ms lag!)
      if (data?.overview) {
        setOverviewStats(data.overview);
      }
      if (Array.isArray(data?.annotators) && data.annotators.length > 0) {
        setAnnotators(data.annotators);
      }

      // 2. Debounced background sync for all other tables/assignments
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        fetchBackendData();
        toast.success("Annotator progress updated in real time", {
          id: "realtime-progress-toast",
          duration: 2500,
        });
      }, 800);
    };

    socket.on("annotation_saved", handleAnnotationSaved);

    return () => {
      socket.off("annotation_saved", handleAnnotationSaved);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Dynamic calculations derived from database records
  const totalDatasetImages = overviewStats?.totalImages || DEFAULT_TOTAL_IMAGES;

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

  const overallProgressPercentage = useMemo(() => {
    return overviewStats?.overallProgress ?? (totalDatasetImages > 0 ? Number(((uniqueCompletedImages / totalDatasetImages) * 100).toFixed(1)) : 0);
  }, [overviewStats, uniqueCompletedImages, totalDatasetImages]);

  // Range preview for assign modal
  const assignRangeCount = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (!isNaN(s) && !isNaN(e) && e >= s && s >= 1 && e <= totalDatasetImages) {
      return e - s + 1;
    }
    return 0;
  }, [assignForm.startIndex, assignForm.endIndex, totalDatasetImages]);

  // Overlap detection
  const detectedOverlaps = useMemo(() => {
    const s = parseInt(assignForm.startIndex, 10);
    const e = parseInt(assignForm.endIndex, 10);
    if (isNaN(s) || isNaN(e) || s < 1 || e > totalDatasetImages || s > e) {
      return [];
    }

    return assignments.filter((asg) => {
      return s <= asg.endIndex && e >= asg.startIndex;
    });
  }, [assignForm.startIndex, assignForm.endIndex, assignments, totalDatasetImages]);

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
      await logoutUser();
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
      await api.post("/admin/annotators", newAnnotatorForm);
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
      await api.patch(`/admin/annotators/${annotator.id}`, { isActive: updatedStatus });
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
    try {
      await api.patch(`/admin/annotators/${selectedAnnotator.id}`, {
        firstName: selectedAnnotator.name.split(" ")[0],
        lastName: selectedAnnotator.name.split(" ").slice(1).join(" "),
        email: selectedAnnotator.email,
        isActive: selectedAnnotator.isActive,
      });
      toast.success("Annotator details updated successfully.");
      setIsEditAnnotatorOpen(false);
      await fetchBackendData();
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
    if (eIdx > totalDatasetImages) {
      toast.error(`Ending index cannot exceed dataset maximum (${totalDatasetImages}).`);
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
      });

      toast.success(
        `Assigned images ${s}–${eIdx} (${count.toLocaleString()} images) to ${targetAnnotator?.name || "annotator"}!`
      );
      setIsAssignRangeOpen(false);
      setAssignForm({ assigneeId: "", startIndex: "", endIndex: "", confirmOverlap: false });
      await fetchBackendData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save assignment.");
    }
  };

  // Delete Assignment
  const handleDeleteAssignment = async () => {
    if (!assignmentToDelete) return;
    try {
      await api.delete(`/admin/assignments/${assignmentToDelete.id}`);
      toast.success(`Assignment for images ${assignmentToDelete.startIndex}–${assignmentToDelete.endIndex} removed.`);
      setIsDeleteConfirmOpen(false);
      setAssignmentToDelete(null);
      await fetchBackendData();
    } catch {
      toast.error("Failed to delete assignment.");
    }
  };

  // Export JSONL File Download from Database
  const handleExportJSONL = async () => {
    try {
      const params = new URLSearchParams();
      if (exportSettings.scope) params.append("status", exportSettings.scope);
      if (exportSettings.annotatorId && exportSettings.annotatorId !== "ALL") {
        params.append("annotatorId", exportSettings.annotatorId);
      }
      params.append("deduplicate", String(exportSettings.deduplicate));

      const res = await api.get(`/admin/export-jsonl?${params.toString()}`, {
        responseType: "blob",
      });

      const blob = new Blob([res.data], { type: "application/x-jsonlines;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const timestamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute("download", `khmer_ocr_dataset_export_${timestamp}.jsonl`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Ground-truth JSONL exported successfully from database!");
      setIsExportJsonlOpen(false);
    } catch (err) {
      console.error("Export error:", err);
      toast.error(err.response?.data?.message || "Failed to download JSONL export.");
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
          </nav>
          <div className="nd-sidebar-quick">
            <div className="nd-quick-card">
              <div className="nd-quick-header">
                <Database size={15} className="nd-quick-icon" />
                <span>{t('dashboard.datasetStatus')}</span>
              </div>
              <div className="nd-quick-body">
                <div className="nd-quick-stat">
                  <strong>{uniqueCompletedImages.toLocaleString()}</strong>
                  <span className="nd-quick-sub">/ {totalDatasetImages.toLocaleString()} {t('dashboard.images')}</span>
                </div>
                <div className="nd-progress-track">
                  <div className="nd-progress-fill" style={{ width: `${overallProgressPercentage}%` }} />
                </div>
                <span className="nd-quick-pct">{overallProgressPercentage}% {t('dashboard.groundTruth')}</span>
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
                </span>
              </div>
              <h1 className="nd-page-title">
                {activeTab === "overview" && t('dashboard.overviewTitle')}
                {activeTab === "annotators" && t('dashboard.annotatorsTitle')}
                {activeTab === "assignments" && t('dashboard.assignmentsTitle')}
                {activeTab === "statistics" && t('dashboard.statisticsTitle')}
              </h1>
            </div>

            <div className="nd-topbar-actions">
              <LanguageToggle />
              <button
                className="nd-btn-outline"
                onClick={fetchBackendData}
                disabled={loading}
                title="Refresh latest progress from server"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                <span>{t('dashboard.sync')}</span>
              </button>

              <button
                className="nd-btn-primary"
                onClick={() => setIsAssignRangeOpen(true)}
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
                      {uniqueCompletedImages.toLocaleString()} of {totalDatasetImages.toLocaleString()} printed Khmer images fully annotated and verified.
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
                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Total Dataset</span>
                  </div>
                  <strong className="nd-stat-val">{totalDatasetImages.toLocaleString()}</strong>
                  <small>Standard printed Khmer images (1–{totalDatasetImages.toLocaleString()})</small>
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Completed</span>
                  </div>
                  <strong className="nd-stat-val">{uniqueCompletedImages.toLocaleString()}</strong>
                  <small>{overallProgressPercentage}% of full training corpus</small>
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Pending Work</span>
                  </div>
                  <strong className="nd-stat-val">{pendingImages.toLocaleString()}</strong>
                  <small>Images awaiting text correction</small>
                </div>

                <div className="nd-stat-card">
                  <div className="nd-stat-card-head">
                    <span className="nd-stat-label">Active Team</span>
                  </div>
                  <strong className="nd-stat-val">{activeAnnotatorsCount}</strong>
                  <small>{annotators.length} total annotators onboarded</small>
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
                  {chartData.length === 0 ? (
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
                      onClick={() => setIsAssignRangeOpen(true)}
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
                      {annotators.length === 0 ? (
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
                    <span>{totalDatasetImages.toLocaleString()} Image Sequential Dataset</span>
                  </div>
                  <h2>Manual Image Range Allocation</h2>
                  <p>
                    Assign discrete index windows (1 to {totalDatasetImages.toLocaleString()}) to individual annotators.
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
                      {assignments.length === 0 ? (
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
                                {asg.createdAt ? new Date(asg.createdAt).toLocaleDateString() : "Recent"}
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
                        })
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
              <div className="nd-stats-grid">
                <div className="nd-stat-card nd-stat-1">
                  <span className="nd-stat-card-head">Corpus Total</span>
                  <strong className="nd-stat-val">{totalDatasetImages.toLocaleString()}</strong>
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
                  {chartData.length === 0 ? (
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
                <p>Partition images from the {totalDatasetImages.toLocaleString()} Khmer OCR dataset (Indices 1 to {totalDatasetImages.toLocaleString()})</p>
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
                    max={totalDatasetImages}
                    required
                    placeholder="e.g. 1"
                    value={assignForm.startIndex}
                    onChange={(e) => setAssignForm({ ...assignForm, startIndex: e.target.value })}
                  />
                </div>
                <div className="nd-form-group">
                  <label>End Image Index * (max: {totalDatasetImages})</label>
                  <input
                    type="number"
                    min={1}
                    max={totalDatasetImages}
                    required
                    placeholder={`e.g. ${Math.min(1000, totalDatasetImages)}`}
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
                    : `Enter valid range (1–${totalDatasetImages.toLocaleString()})`}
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
                <p>Generate valid UTF-8 formatted dataset for Khmer OCR LLM pre-training from database</p>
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
                      {a.name} ({a.completedCount || 0} completed)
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
                  <span>Output Preview (Live Database UTF-8 JSONL)</span>
                  <span className="nd-tag-green">Khmer Unicode Verified</span>
                </div>
                <pre className="nd-jsonl-code">
                  <code className="block overflow-x-auto">
                    {`{"image_id":"img_000001","image_index":1,"image_url":"https://.../img_000001.jpg","ground_truth_text":"អត្ថបទគំរូភាសាខ្មែរដែលបានផ្ទៀងផ្ទាត់រួច...","annotator_id":"${annotators[0]?.id || "ann-id"}","annotator_name":"${annotators[0]?.name || "Annotator"}","status":"completed","updated_at":"${new Date().toISOString()}"}`}
                  </code>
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
  font-family: 'Outfit', 'Kantumruy Pro', 'Koh Santepheap', system-ui, -apple-system, sans-serif;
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
  font-family: 'Kantumruy Pro', 'Koh Santepheap', 'Battambang', system-ui, sans-serif !important;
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
  flex-direction: column;
  gap: 2px;
  padding: 6px 10px 14px;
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
