import React, { useState, useRef, useCallback } from "react";
import {
  Upload, FileArchive, CheckCircle2, AlertTriangle, X,
  Loader2, CloudUpload, Database, ArrowRight,
  RotateCcw, ChevronLeft, ChevronRight, FileImage, Trash2
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { configure, BlobReader, ZipReader } from "@zip.js/zip.js";
import api from "../../../../api.js";

// Native decompressor for individual ZIP entries using browser-native DecompressionStream ('deflate-raw')
// Bypasses web workers, wasm loaders, and Chromium stream closure issues on large files (>2GB)
async function decompressZipEntry(file, entry, asText = false, mimeType = "application/octet-stream") {
  const headerBuf = await file.slice(entry.offset, entry.offset + 30).arrayBuffer();
  const view = new DataView(headerBuf);
  const fnLen = view.getUint16(26, true);
  const efLen = view.getUint16(28, true);
  const dataOffset = entry.offset + 30 + fnLen + efLen;
  const compSlice = file.slice(dataOffset, dataOffset + entry.compressedSize);
  let stream = compSlice.stream();
  if (entry.compressionMethod === 8) {
    stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
  }
  const res = new Response(stream);
  if (asText) {
    return await res.text();
  }
  const blob = await res.blob();
  return mimeType ? new Blob([blob], { type: mimeType }) : blob;
}

const BATCH_SIZE = 100;
const VITE_BASE_URL = import.meta.env.VITE_BASE_URL || "http://localhost:3000";

// ── helpers ───────────────────────────────────────────────────────────────────
function parseJsonlOrJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("[")) {
    try {
      const arr = JSON.parse(trimmed);
      if (Array.isArray(arr)) return arr;
    } catch (_) {}
  }
  return trimmed
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try { return JSON.parse(line); }
      catch { return null; }
    })
    .filter(Boolean);
}

function basename(p) {
  return (p || "").split("/").pop().split("\\").pop();
}

function getMimeType(filename) {
  const ext = (filename.split(".").pop() || "").toLowerCase();
  const map = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp"
  };
  return map[ext] || "image/png";
}

// ── sub-components ────────────────────────────────────────────────────────────
function StepIndicator({ step, t }) {
  const steps = [
    t("datasetUpload.selectFiles"),
    t("datasetUpload.preview"),
    t("datasetUpload.uploading"),
    t("datasetUpload.done")
  ];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 32 }}>
      {steps.map((label, i) => {
        const idx = i + 1;
        const active = step === idx;
        const done   = step > idx;
        return (
          <React.Fragment key={idx}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{
                width: 32, height: 32, borderRadius: "50%",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 13, fontWeight: 700,
                background: done ? "var(--accent-lime, #84CC16)" : active ? "var(--accent-violet, #A78BFA)" : "var(--bg-card-subtle, #F9FAFB)",
                color: done || active ? "#fff" : "var(--text-muted, #6B7280)",
                border: `2px solid ${done ? "var(--accent-lime, #84CC16)" : active ? "var(--accent-violet, #A78BFA)" : "var(--border-color, #E5E7EB)"}`,
                transition: "all 0.3s",
              }}>
                {done ? <CheckCircle2 size={16} /> : idx}
              </div>
              <span style={{ fontSize: 11, fontWeight: active ? 600 : 400, color: active ? "var(--text-main)" : "var(--text-muted)" }}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div style={{
                flex: 1, height: 2, margin: "0 8px", marginBottom: 20,
                background: step > i + 1 ? "var(--accent-lime, #84CC16)" : "var(--border-color, #E5E7EB)",
                transition: "background 0.4s",
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function DropZone({ label, icon: Icon, accept, onFile, hint, selectedFile, isReading, t }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFile(files[0]);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => {
        if (!isReading) inputRef.current?.click();
      }}
      style={{
        border: `2px dashed ${dragging ? "var(--accent-violet, #A78BFA)" : selectedFile ? "var(--accent-lime, #84CC16)" : "var(--border-color, #E5E7EB)"}`,
        borderRadius: 12,
        padding: "36px 24px",
        textAlign: "center",
        cursor: isReading ? "wait" : "pointer",
        background: dragging ? "rgba(167,139,250,0.06)" : selectedFile ? "rgba(132,204,22,0.05)" : "var(--bg-card-subtle, #F9FAFB)",
        transition: "all 0.2s",
        userSelect: "none",
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onFile(files[0]);
          e.target.value = "";
        }}
      />
      {isReading ? (
        <div>
          <Loader2 size={32} className="db-spinning" style={{ color: "var(--accent-lime, #84CC16)", margin: "0 auto 10px" }} />
          <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-main)" }}>
            {t("datasetUpload.readingZip")}
          </div>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{t("datasetUpload.readingZipHint")}</span>
        </div>
      ) : (
        <>
          <Icon size={32} style={{ color: selectedFile ? "var(--accent-lime, #84CC16)" : "var(--text-muted, #6B7280)", margin: "0 auto 10px" }} />
          {selectedFile ? (
            <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-main)" }}>
              {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB) ✓
            </div>
          ) : (
            <div style={{ fontWeight: 500, fontSize: 13, color: "var(--text-muted)" }}>
              {label}<br />
              <span style={{ fontSize: 11 }}>{hint}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────
export default function DatasetUploadTab({ onDone, onRefresh }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);

  // Step 1: ZIP Archive & Parsing
  const [zipFile, setZipFile] = useState(null);
  const [zipReader, setZipReader] = useState(null);
  const [zipEntriesMap, setZipEntriesMap] = useState(null);
  const [isReadingZip, setIsReadingZip] = useState(false);

  // Dataset Maintenance (Delete Range)
  const [deleteStart, setDeleteStart] = useState("");
  const [deleteEnd, setDeleteEnd] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState("");
  const [zipError, setZipError] = useState("");
  const [foundLabelFile, setFoundLabelFile] = useState("");
  const [imageEntryNames, setImageEntryNames] = useState([]);
  const [jsonEntries, setJsonEntries] = useState([]);

  // Step 2: preview
  const [matched, setMatched] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  const [previewPage, setPreviewPage] = useState(1);
  const PREVIEW_PAGE_SIZE = 20;

  // Step 3: upload progress
  const [sessionId, setSessionId] = useState(null);
  const [progressTotal, setProgressTotal] = useState(0);
  const [progressDone, setProgressDone]   = useState(0);
  const [progressUploaded, setProgressUploaded] = useState(0);
  const [progressSkipped, setProgressSkipped]   = useState(0);
  const [progressFailed, setProgressFailed]     = useState(0);
  const [currentFile, setCurrentFile]     = useState("");
  const [uploadError, setUploadError]     = useState("");

  // Step 4: summary
  const [summary, setSummary] = useState(null);

  // ── Step 1: Parse ZIP central directory lazily with streaming BlobReader ────
  const handleZipFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setZipError("Please select a valid .zip file containing images and JSON/JSONL.");
      return;
    }

    setZipError("");
    setIsReadingZip(true);
    setZipFile(file);

    console.log("[DatasetUpload] Reading ZIP file:", file.name, (file.size / (1024 * 1024)).toFixed(1), "MB");
    try {
      // Scan central directory (instant metadata extraction)
      const reader = new ZipReader(new BlobReader(file));
      const entries = await reader.getEntries();
      console.log("[DatasetUpload] ZIP central directory entries found:", entries.length);

      // Find label file (.json or .jsonl)
      const labelEntry = entries.find((e) => {
        const lower = e.filename.toLowerCase();
        return !e.directory && !e.filename.startsWith("__MACOSX") && (lower.endsWith(".jsonl") || lower.endsWith(".json"));
      });

      if (!labelEntry) {
        throw new Error("No .json or .jsonl label file was found inside this ZIP archive.");
      }
      setFoundLabelFile(basename(labelEntry.filename));

      // Decompress label file directly with browser native DecompressionStream
      const labelText = await decompressZipEntry(file, labelEntry, true);
      const parsedEntries = parseJsonlOrJson(labelText);
      if (!parsedEntries.length) {
        throw new Error(`Found ${basename(labelEntry.filename)}, but it contained no valid label records.`);
      }
      setJsonEntries(parsedEntries);
      console.log("[DatasetUpload] Parsed label records:", parsedEntries.length);

      // Filter image entries
      const imgEntries = entries.filter((e) => {
        if (e.directory || e.filename.startsWith("__MACOSX")) return false;
        return /\.(png|jpg|jpeg|webp)$/i.test(e.filename);
      });

      if (!imgEntries.length) {
        throw new Error("No images (.png, .jpg, .jpeg, .webp) were found inside this ZIP archive.");
      }

      // Map path -> entry for instant chunk extraction in Step 3
      const entryMap = new Map();
      const imgPaths = [];
      for (const e of imgEntries) {
        entryMap.set(e.filename, e);
        imgPaths.push(e.filename);
      }

      setZipReader(reader);
      setZipEntriesMap(entryMap);
      setImageEntryNames(imgPaths);
      console.log("[DatasetUpload] Image entries found:", imgPaths.length);
    } catch (err) {
      console.error("ZIP reading error:", err);
      const errMsg = err?.message || (typeof err === "string" ? err : "Failed to read ZIP file.");
      if (err?.name === "NotReadableError" || errMsg.includes("could not be read")) {
        setZipError(t("datasetUpload.fileLockedError"));
      } else {
        setZipError(errMsg);
      }
      setZipReader(null);
      setZipEntriesMap(null);
      setZipFile(null);
    } finally {
      setIsReadingZip(false);
    }
  }, [t]);

  // ── Step 2: Match entries ──────────────────────────────────────────────────
  const handlePreview = () => {
    if (!zipEntriesMap || !imageEntryNames.length || !jsonEntries.length) return;

    const labelMap = new Map();
    for (const entry of jsonEntries) {
      const fn = basename(entry.path || entry.filename || "");
      if (fn) labelMap.set(fn, entry);
    }

    const m = [];
    const um = [];

    for (const zipPath of imageEntryNames) {
      const fileName = basename(zipPath);
      if (labelMap.has(fileName)) {
        m.push({
          zipPath,
          fileName,
          label: labelMap.get(fileName),
        });
      } else {
        um.push({ zipPath, fileName });
      }
    }

    setMatched(m);
    setUnmatched(um);
    setPreviewPage(1);
    setStep(2);
  };

  // ── Step 3: Lazy Batch Upload (Decompress on-the-fly) ───────────────────────
  const handleUpload = async () => {
    if (!zipEntriesMap || !matched.length) return;

    const sid = crypto.randomUUID();
    setSessionId(sid);
    setProgressTotal(matched.length);
    setProgressDone(0);
    setProgressUploaded(0);
    setProgressSkipped(0);
    setProgressFailed(0);
    setCurrentFile("");
    setUploadError("");
    setStep(3);

    const evtSource = new EventSource(
      `${VITE_BASE_URL}/api/admin/upload-dataset/progress/${sid}`,
      { withCredentials: true }
    );

    evtSource.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "progress") {
          setProgressDone(data.done);
          setProgressUploaded(data.uploaded);
          setProgressSkipped(data.skipped);
          setProgressFailed(data.failed);
          setCurrentFile(data.current || "");
        } else if (data.type === "done") {
          setSummary({
            uploaded: data.uploaded,
            skipped: data.skipped,
            failed: data.failed,
            total: data.total,
          });
          evtSource.close();
          if (zipReader) { zipReader.close().catch(() => {}); }
          setStep(4);
        }
      } catch (_) {}
    };

    evtSource.onerror = () => {
      evtSource.close();
      setUploadError("Connection to progress stream lost. The upload may still be running in the background.");
    };

    const totalBatches = Math.ceil(matched.length / BATCH_SIZE);

    for (let i = 0; i < totalBatches; i++) {
      const batchItems = matched.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
      const form = new FormData();
      form.append("sessionId", sid);
      form.append("batchIndex", String(i));
      form.append("totalBatches", String(totalBatches));
      form.append("totalFiles", String(matched.length));

      // Only send labels for items in this specific batch (drastically reduces payload size from 19MB to ~150KB per batch)
      const batchLabels = batchItems.map((item) => ({
        path: item.label?.path || item.fileName,
        filename: item.fileName,
        book_id: item.label?.book_id || "unknown",
        content: item.label?.content || "",
      }));
      form.append("labels", JSON.stringify(batchLabels));

      for (const item of batchItems) {
        const zipEntry = zipEntriesMap.get(item.zipPath);
        if (zipEntry) {
          const mime = getMimeType(item.fileName);
          const blob = await decompressZipEntry(zipFile, zipEntry, false, mime);
          const file = new File([blob], item.fileName, { type: mime });
          form.append("images", file, item.fileName);
        }
      }

      try {
        const resp = await api.post("/admin/upload-dataset", form, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 10 * 60 * 1000,
        });

        if (resp.data?.isDone) {
          setSummary({
            uploaded: resp.data.uploaded ?? 0,
            skipped: resp.data.skipped ?? 0,
            failed: resp.data.failed ?? 0,
            total: resp.data.total ?? matched.length,
          });
          evtSource.close();
          setStep(4);
        }
      } catch (err) {
        console.error(`Batch ${i} failed:`, err);
        setUploadError(`Batch ${i + 1} failed: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  // ── Reset ───────────────────────────────────────────────────────────────────
  const handleReset = () => {
    if (zipReader) { try { zipReader.close(); } catch (_) {} }
    setStep(1);
    setZipFile(null);
    setZipReader(null);
    setZipEntriesMap(null);
    setIsReadingZip(false);
    setZipError("");
    setFoundLabelFile("");
    setImageEntryNames([]);
    setJsonEntries([]);
    setMatched([]);
    setUnmatched([]);
    setSessionId(null);
    setSummary(null);
    setUploadError("");
    setProgressDone(0);
  };

  // ── Pagination helpers ──────────────────────────────────────────────────────
  const totalPreviewPages = Math.ceil(matched.length / PREVIEW_PAGE_SIZE);
  const previewSlice = matched.slice(
    (previewPage - 1) * PREVIEW_PAGE_SIZE,
    previewPage * PREVIEW_PAGE_SIZE
  );

  const dStart = parseInt(deleteStart, 10);
  const dEnd = parseInt(deleteEnd, 10);
  const deleteRangeCount = (!isNaN(dStart) && !isNaN(dEnd) && dStart > 0 && dEnd >= dStart)
    ? (dEnd - dStart + 1)
    : 0;

  const handleConfirmDeleteRange = async () => {
    if (deleteRangeCount <= 0 || isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    setDeleteSuccessMsg("");

    try {
      const res = await api.delete("/admin/images/delete-range", {
        data: { startIndex: dStart, endIndex: dEnd },
        params: { startIndex: dStart, endIndex: dEnd }
      });
      const count = res.data.deletedImages ?? 0;
      if (count > 0) {
        setDeleteSuccessMsg(t("datasetUpload.deleteSuccess", { count: count.toLocaleString() }));
      } else {
        setDeleteSuccessMsg(res.data.message || `Range #${dStart}–#${dEnd} had no images (0 deleted).`);
      }
      setIsDeleteModalOpen(false);
      setDeleteStart("");
      setDeleteEnd("");
      if (onRefresh) {
        await onRefresh();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to delete image range.";
      setDeleteError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const pct = progressTotal > 0 ? Math.round((progressDone / progressTotal) * 100) : 0;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <StepIndicator step={step} t={t} />

      {/* ─ STEP 1: SELECT ZIP FILE ──────────────────────────────────────── */}
      {step === 1 && (
        <>
        <div className="nd-card" style={{ padding: "32px 36px" }}>
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{t("datasetUpload.zipTitle")}</h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              {t("datasetUpload.zipDesc")}
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <DropZone
              label={t("datasetUpload.dropZip")}
              icon={FileArchive}
              accept=".zip,application/zip"
              onFile={handleZipFile}
              hint={t("datasetUpload.dropZipHint")}
              selectedFile={zipFile}
              isReading={isReadingZip}
              t={t}
            />
          </div>

          {zipError && (
            <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 8, background: "rgba(239,68,68,0.08)", color: "#EF4444", fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
              <AlertTriangle size={15} /> {zipError}
            </div>
          )}

          {imageEntryNames.length > 0 && jsonEntries.length > 0 && (
            <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 8, background: "rgba(132,204,22,0.08)", fontSize: 13, color: "var(--text-main)", display: "flex", gap: 10, alignItems: "center" }}>
              <CheckCircle2 size={16} style={{ color: "var(--accent-lime, #84CC16)", flexShrink: 0 }} />
              <div>
                {t("datasetUpload.zipDetected", {
                  images: imageEntryNames.length.toLocaleString(),
                  labels: jsonEntries.length.toLocaleString(),
                  file: foundLabelFile,
                })}
              </div>
            </div>
          )}

          <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end" }}>
            <button
              className="nd-btn-primary"
              disabled={imageEntryNames.length === 0 || jsonEntries.length === 0 || isReadingZip}
              onClick={handlePreview}
              style={{ opacity: imageEntryNames.length === 0 || jsonEntries.length === 0 || isReadingZip ? 0.45 : 1 }}
            >
              {t("datasetUpload.previewValidate")} <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Dataset Maintenance (Delete Range) Card */}
        <div className="nd-card" style={{ padding: "28px 36px", marginTop: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <Trash2 size={20} style={{ color: "var(--accent-rose, #EF4444)" }} />
            <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
              {t("datasetUpload.maintenanceTitle")}
            </h2>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
            {t("datasetUpload.maintenanceDesc")}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div className="nd-form-group">
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                {t("datasetUpload.startImageIndex")}
              </label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 1"
                value={deleteStart}
                onChange={(e) => {
                  setDeleteStart(e.target.value);
                  setDeleteError("");
                  setDeleteSuccessMsg("");
                }}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-color)",
                  background: "var(--bg-card)",
                  color: "var(--text-main)",
                  fontSize: 14,
                }}
              />
            </div>
            <div className="nd-form-group">
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                {t("datasetUpload.endImageIndex")}
              </label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 100"
                value={deleteEnd}
                onChange={(e) => {
                  setDeleteEnd(e.target.value);
                  setDeleteError("");
                  setDeleteSuccessMsg("");
                }}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-color)",
                  background: "var(--bg-card)",
                  color: "var(--text-main)",
                  fontSize: 14,
                }}
              />
            </div>
          </div>

          {deleteRangeCount > 0 && (
            <div className="nd-preview-box" style={{ marginTop: 14 }}>
              <span className="nd-text-muted">Targeted Range Count:</span>
              <strong>{deleteRangeCount.toLocaleString()} Images</strong>
            </div>
          )}

          {deleteError && (
            <div className="nd-conflict-notice" style={{ marginTop: 14 }}>
              <AlertTriangle size={15} />
              <span>{deleteError}</span>
            </div>
          )}

          {deleteSuccessMsg && (
            <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 8, background: "rgba(132,204,22,0.08)", color: "var(--accent-lime, #84CC16)", fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
              <CheckCircle2 size={16} />
              <span>{deleteSuccessMsg}</span>
            </div>
          )}

          <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn--delete"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: deleteRangeCount > 0 ? "pointer" : "not-allowed",
                opacity: deleteRangeCount > 0 ? 1 : 0.5
              }}
              disabled={deleteRangeCount <= 0 || isDeleting}
              onClick={() => {
                const s = parseInt(deleteStart, 10);
                const e = parseInt(deleteEnd, 10);
                if (isNaN(s) || isNaN(e) || s < 1 || s > e) {
                  setDeleteError("Please enter a valid starting and ending index.");
                  return;
                }
                setIsDeleteModalOpen(true);
              }}
            >
              <Trash2 size={15} />
              {t("datasetUpload.inspectDeleteBtn")}
            </button>
          </div>
        </div>
        </>
      )}

      {/* ─ STEP 2: PREVIEW & VALIDATE ───────────────────────────────────── */}
      {step === 2 && (
        <div className="nd-card" style={{ padding: "28px 36px" }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
            <div style={{ flex: 1, padding: "14px 18px", borderRadius: 10, background: "rgba(132,204,22,0.08)", border: "1px solid rgba(132,204,22,0.2)" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--accent-lime, #84CC16)" }}>{matched.length.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>✅ {t("datasetUpload.matchedImages")}</div>
            </div>
            {unmatched.length > 0 && (
              <div style={{ flex: 1, padding: "14px 18px", borderRadius: 10, background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)" }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#F59E0B" }}>{unmatched.length.toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>⚠️ {t("datasetUpload.unmatchedImages")}</div>
              </div>
            )}
          </div>

          {unmatched.length > 0 && (
            <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 8, background: "rgba(245,158,11,0.07)", fontSize: 12, color: "var(--text-muted)", border: "1px solid rgba(245,158,11,0.2)" }}>
              <AlertTriangle size={13} style={{ display: "inline", marginRight: 6, color: "#F59E0B" }} />
              {t("datasetUpload.unmatchedWarning", { count: unmatched.length })}{" "}
              <span style={{ fontFamily: "monospace" }}>{unmatched.slice(0, 5).map(f => f.fileName).join(", ")}{unmatched.length > 5 ? ` +${unmatched.length - 5} more` : ""}</span>
            </div>
          )}

          <div className="nd-table-wrap" style={{ marginBottom: 16 }}>
            <table className="nd-table" style={{ fontSize: 12 }}>
              <thead>
                <tr>
                  <th><FileImage size={12} style={{ display: "inline", marginRight: 4 }} />{t("datasetUpload.colFilename")}</th>
                  <th>{t("datasetUpload.colBookId")}</th>
                  <th>{t("datasetUpload.colContent")}</th>
                </tr>
              </thead>
              <tbody>
                {previewSlice.map(({ fileName, label }, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: "monospace", fontSize: 11 }}>{fileName}</td>
                    <td style={{ fontSize: 11 }}>{label.book_id || "—"}</td>
                    <td style={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11, color: "var(--text-muted)" }}>
                      {label.content ? label.content.slice(0, 80) + (label.content.length > 80 ? "…" : "") : <em>{t("datasetUpload.emptyContent")}</em>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPreviewPages > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20, fontSize: 12 }}>
              <button className="nd-btn-outline" disabled={previewPage === 1} onClick={() => setPreviewPage(p => p - 1)} style={{ padding: "4px 10px" }}>
                <ChevronLeft size={14} />
              </button>
              <span style={{ color: "var(--text-muted)" }}>{t("datasetUpload.page", { current: previewPage, total: totalPreviewPages })}</span>
              <button className="nd-btn-outline" disabled={previewPage === totalPreviewPages} onClick={() => setPreviewPage(p => p + 1)} style={{ padding: "4px 10px" }}>
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-color)", paddingTop: 20 }}>
            <button className="nd-btn-outline" onClick={() => setStep(1)}>
              <RotateCcw size={14} /> {t("datasetUpload.back")}
            </button>
            <button
              className="nd-btn-primary"
              disabled={matched.length === 0}
              onClick={handleUpload}
            >
              <CloudUpload size={15} />
              {t("datasetUpload.uploadAction", { count: matched.length.toLocaleString() })}
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 3: UPLOADING (SSE Live Progress) ─────────────────────────── */}
      {step === 3 && (
        <div className="nd-card" style={{ padding: "36px 36px", textAlign: "center" }}>
          <div style={{ display: "inline-flex", padding: 14, borderRadius: 16, background: "rgba(167,139,250,0.1)", marginBottom: 16 }}>
            <CloudUpload size={32} style={{ color: "var(--accent-violet, #A78BFA)" }} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{t("datasetUpload.uploadingTitle")}</h2>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28 }}>
            {t("datasetUpload.doNotClose")}
          </p>

          {/* Progress bar */}
          <div style={{ height: 10, borderRadius: 5, background: "var(--border-color)", overflow: "hidden", marginBottom: 12 }}>
            <div style={{
              height: "100%",
              width: `${pct}%`,
              background: "linear-gradient(90deg, var(--accent-lime, #84CC16), var(--accent-violet, #A78BFA))",
              transition: "width 0.3s ease",
              borderRadius: 5,
            }} />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 24 }}>
            <span>{t("datasetUpload.completedPct", { pct })}</span>
            <span>{t("datasetUpload.completedImages", { done: progressDone.toLocaleString(), total: progressTotal.toLocaleString() })}</span>
          </div>

          {/* Sub-counters */}
          <div style={{ display: "flex", justifyContent: "center", gap: 20, fontSize: 12, marginBottom: 24 }}>
            <span style={{ color: "var(--accent-lime, #84CC16)" }}>{t("datasetUpload.statUploaded", { count: progressUploaded.toLocaleString() })}</span>
            <span style={{ color: "var(--text-muted)" }}>{t("datasetUpload.statSkipped", { count: progressSkipped.toLocaleString() })}</span>
            {progressFailed > 0 && <span style={{ color: "#EF4444" }}>{t("datasetUpload.statFailed", { count: progressFailed.toLocaleString() })}</span>}
          </div>

          {currentFile && (
            <div style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 400, margin: "0 auto" }}>
              {t("datasetUpload.processingFile", { file: currentFile })}
            </div>
          )}

          {uploadError && (
            <div style={{ marginTop: 20 }}>
              <div style={{ padding: "10px 14px", borderRadius: 8, background: "rgba(239,68,68,0.08)", color: "#EF4444", fontSize: 12, marginBottom: 14 }}>
                <AlertTriangle size={13} style={{ display: "inline", marginRight: 6 }} />
                {uploadError}
              </div>
              <button className="nd-btn-outline" onClick={() => setStep(2)}>
                <RotateCcw size={14} /> {t("datasetUpload.backToPreview")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─ STEP 4: DONE ─────────────────────────────────────────────────── */}
      {step === 4 && summary && (
        <div className="nd-card" style={{ padding: "40px 36px", textAlign: "center" }}>
          <CheckCircle2 size={48} style={{ color: "var(--accent-lime, #84CC16)", marginBottom: 16 }} />
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{t("datasetUpload.uploadComplete")}</h2>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28 }}>
            {t("datasetUpload.r2StoredDesc")}
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: 24, marginBottom: 32 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--accent-lime, #84CC16)" }}>{summary.uploaded.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("datasetUpload.uploadedLabel")}</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--text-muted)" }}>{summary.skipped.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("datasetUpload.skippedLabel")}</div>
            </div>
            {summary.failed > 0 && (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#EF4444" }}>{summary.failed.toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "#EF4444" }}>{t("datasetUpload.failedLabel")}</div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button className="nd-btn-outline" onClick={handleReset}>
              <RotateCcw size={15} /> {t("datasetUpload.uploadAnother")}
            </button>
            {onDone && (
              <button className="nd-btn-primary" onClick={onDone}>
                <Database size={15} /> {t("datasetUpload.goToAssignments")}
              </button>
            )}
          </div>
        </div>
      )}
      {/* Delete Range Confirmation Modal */}
      {isDeleteModalOpen && (
        <div
          className="nd-modal-overlay"
          onClick={() => {
            if (!isDeleting) setIsDeleteModalOpen(false);
          }}
        >
          <div
            className="dialog"
            role="alertdialog"
            aria-labelledby="dialog-title-del-range"
            aria-describedby="dialog-text-del-range"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog__icon-wrapper" aria-hidden="true">
              <Trash2 size={26} strokeWidth={2} />
            </div>

            <h2 className="dialog__title" id="dialog-title-del-range">
              {t("datasetUpload.deleteConfirmTitle")}
            </h2>

            <p className="dialog__text" id="dialog-text-del-range">
              {t("datasetUpload.deleteConfirmDesc", { start: dStart, end: dEnd })}
            </p>

            <ul style={{ textAlign: "left", fontSize: 13, color: "var(--text-muted)", margin: "0 0 16px 20px", padding: 0, lineHeight: 1.6 }}>
              <li>{t("datasetUpload.deleteBulletImages")}</li>
              <li>{t("datasetUpload.deleteBulletAnnotations")}</li>
              <li>{t("datasetUpload.deleteBulletAssignments")}</li>
            </ul>

            {deleteError && (
              <div className="nd-conflict-notice" style={{ marginBottom: 16 }}>
                <AlertTriangle size={15} />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="dialog__actions">
              <button
                className="btn btn--cancel"
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  if (!isDeleting) setIsDeleteModalOpen(false);
                }}
              >
                {t("datasetUpload.cancel")}
              </button>
              <button
                className="btn btn--delete"
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteRange}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={18} className="nd-spinner" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  t("datasetUpload.confirmDeleteAction")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}