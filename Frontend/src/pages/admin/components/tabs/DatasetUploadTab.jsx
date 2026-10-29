import React, { useState, useRef, useCallback } from "react";
import {
  Upload, FileJson, CheckCircle2, AlertTriangle, X,
  Loader2, CloudUpload, Database, ArrowRight, FolderOpen,
  RotateCcw, ChevronLeft, ChevronRight, FileImage
} from "lucide-react";
import { useTranslation } from "react-i18next";
import api from "../../../../api.js";

const BATCH_SIZE = 500;
const VITE_BASE_URL = import.meta.env.VITE_BASE_URL || "http://localhost:3000";

// ── helpers ───────────────────────────────────────────────────────────────────
function parseJsonl(text) {
  return text
    .trim()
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

// ── sub-components ────────────────────────────────────────────────────────────
function StepIndicator({ step, t }) {
  const steps = [
    t ? t("datasetUpload.selectFiles") : "Select Files",
    t ? t("datasetUpload.preview") : "Preview",
    t ? t("datasetUpload.uploading") : "Upload",
    t ? t("datasetUpload.done") : "Done"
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

function DropZone({ label, icon: Icon, accept, multiple, webkitdirectory, onFiles, hint, count }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) onFiles(files);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? "var(--accent-violet, #A78BFA)" : count ? "var(--accent-lime, #84CC16)" : "var(--border-color, #E5E7EB)"}`,
        borderRadius: 12,
        padding: "28px 24px",
        textAlign: "center",
        cursor: "pointer",
        background: dragging ? "rgba(167,139,250,0.06)" : count ? "rgba(132,204,22,0.05)" : "var(--bg-card-subtle, #F9FAFB)",
        transition: "all 0.2s",
        userSelect: "none",
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        {...(webkitdirectory ? { webkitdirectory: "", directory: "" } : {})}
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      <Icon size={28} style={{ color: count ? "var(--accent-lime, #84CC16)" : "var(--text-muted, #6B7280)", marginBottom: 8 }} />
      {count ? (
        <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-main)" }}>
          {count.toLocaleString()} {label.includes("jsonl") ? "entries" : "image files"} selected ✓
        </div>
      ) : (
        <div style={{ fontWeight: 500, fontSize: 13, color: "var(--text-muted)" }}>
          {label}<br />
          <span style={{ fontSize: 11 }}>{hint}</span>
        </div>
      )}
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────
export default function DatasetUploadTab({ onDone }) {
  const { t } = useTranslation();
  const [step, setStep]             = useState(1);

  // Step 1
  const [imageFiles, setImageFiles]   = useState([]);
  const [jsonlEntries, setJsonlEntries] = useState([]);
  const [jsonlError, setJsonlError]   = useState("");

  // Step 2 — preview
  const [matched, setMatched]         = useState([]);
  const [unmatched, setUnmatched]     = useState([]);
  const [previewPage, setPreviewPage] = useState(1);
  const PREVIEW_PAGE_SIZE = 20;

  // Step 3 — upload progress
  const [sessionId, setSessionId]         = useState(null);
  const [progressTotal, setProgressTotal] = useState(0);
  const [progressDone, setProgressDone]   = useState(0);
  const [progressUploaded, setProgressUploaded] = useState(0);
  const [progressSkipped, setProgressSkipped]   = useState(0);
  const [progressFailed, setProgressFailed]     = useState(0);
  const [currentFile, setCurrentFile]     = useState("");
  const [uploadError, setUploadError]     = useState("");

  // Step 4 — summary
  const [summary, setSummary] = useState(null);

  // ── Step 1: parse JSONL ─────────────────────────────────────────────────────
  const handleJsonlFiles = useCallback((files) => {
    const file = files[0];
    if (!file) return;
    if (!file.name.endsWith(".jsonl")) {
      setJsonlError("Please select a valid .jsonl file.");
      return;
    }
    setJsonlError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const entries = parseJsonl(e.target.result);
      setJsonlEntries(entries);
    };
    reader.readAsText(file, "utf-8");
  }, []);

  const handleImageFiles = useCallback((files) => {
    const imgs = files.filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f.name));
    setImageFiles(imgs);
  }, []);

  // ── Step 2: match images to JSONL ──────────────────────────────────────────
  const handlePreview = () => {
    const labelMap = new Map();
    for (const entry of jsonlEntries) {
      const fn = basename(entry.path || entry.filename || "");
      if (fn) labelMap.set(fn, entry);
    }
    const m = [], um = [];
    for (const f of imageFiles) {
      if (labelMap.has(f.name)) m.push({ file: f, label: labelMap.get(f.name) });
      else um.push(f);
    }
    setMatched(m);
    setUnmatched(um);
    setPreviewPage(1);
    setStep(2);
  };

  // ── Step 3: start upload ────────────────────────────────────────────────────
  const handleUpload = async () => {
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

    // 1. Open SSE connection for live progress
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
          setStep(4);
        }
      } catch (_) {}
    };

    evtSource.onerror = () => {
      evtSource.close();
      setUploadError("Connection to progress stream lost. The upload may still be running in the background.");
    };

    // 2. Build full labels JSON once (sent with every batch)
    const labelsJson = JSON.stringify(
      jsonlEntries.map((e) => ({
        path: e.path || "",
        book_id: e.book_id || "unknown",
        content: e.content || "",
      }))
    );

    const totalBatches = Math.ceil(matched.length / BATCH_SIZE);

    // 3. Send batches sequentially
    for (let i = 0; i < totalBatches; i++) {
      const batch = matched.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
      const form = new FormData();
      form.append("sessionId", sid);
      form.append("batchIndex", String(i));
      form.append("totalBatches", String(totalBatches));
      form.append("totalFiles", String(matched.length));
      form.append("labels", labelsJson);
      for (const { file } of batch) {
        form.append("images", file, file.name);
      }

      try {
        const resp = await api.post("/admin/upload-dataset", form, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 10 * 60 * 1000, // 10 min timeout per batch
        });

        // Fallback: if backend returns isDone in HTTP response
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
    setStep(1);
    setImageFiles([]);
    setJsonlEntries([]);
    setJsonlError("");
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

  const pct = progressTotal > 0 ? Math.round((progressDone / progressTotal) * 100) : 0;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <StepIndicator step={step} t={t} />

      {/* ─ STEP 1: SELECT FILES ─────────────────────────────────────────── */}
      {step === 1 && (
        <div className="nd-card" style={{ padding: "32px 36px" }}>
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{t("datasetUpload.selectFiles")}</h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              Select the folder of images and the accompanying <code>.jsonl</code> label file.
              The JSONL file must have one entry per line with <code>path</code>, <code>book_id</code>, and <code>content</code> fields.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <DropZone
              label={t("datasetUpload.dropImages")}
              icon={FolderOpen}
              multiple
              webkitdirectory
              onFiles={handleImageFiles}
              hint={t("datasetUpload.dropImagesHint")}
              count={imageFiles.length}
            />

            <DropZone
              label={t("datasetUpload.dropJsonl")}
              icon={FileJson}
              accept=".jsonl"
              onFiles={handleJsonlFiles}
              hint={t("datasetUpload.dropJsonlHint")}
              count={jsonlEntries.length}
            />
          </div>

          {jsonlError && (
            <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 8, background: "rgba(239,68,68,0.08)", color: "#EF4444", fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
              <AlertTriangle size={15} /> {jsonlError}
            </div>
          )}

          {imageFiles.length > 0 && jsonlEntries.length > 0 && (
            <div style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, background: "rgba(132,204,22,0.08)", fontSize: 13, color: "var(--text-main)", display: "flex", gap: 8, alignItems: "center" }}>
              <CheckCircle2 size={15} style={{ color: "var(--accent-lime, #84CC16)" }} />
              {imageFiles.length.toLocaleString()} images · {jsonlEntries.length.toLocaleString()} label entries ready
            </div>
          )}

          <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end" }}>
            <button
              className="nd-btn-primary"
              disabled={imageFiles.length === 0 || jsonlEntries.length === 0}
              onClick={handlePreview}
              style={{ opacity: imageFiles.length === 0 || jsonlEntries.length === 0 ? 0.45 : 1 }}
            >
              {t("datasetUpload.previewValidate")} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 2: PREVIEW & VALIDATE ───────────────────────────────────── */}
      {step === 2 && (
        <div className="nd-card" style={{ padding: "28px 36px" }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
            <div style={{ flex: 1, padding: "14px 18px", borderRadius: 10, background: "rgba(132,204,22,0.08)", border: "1px solid rgba(132,204,22,0.2)" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--accent-lime, #84CC16)" }}>{matched.length.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>✅ Matched images (will upload)</div>
            </div>
            {unmatched.length > 0 && (
              <div style={{ flex: 1, padding: "14px 18px", borderRadius: 10, background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)" }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#F59E0B" }}>{unmatched.length.toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>⚠️ No JSONL match (will skip)</div>
              </div>
            )}
          </div>

          {unmatched.length > 0 && (
            <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 8, background: "rgba(245,158,11,0.07)", fontSize: 12, color: "var(--text-muted)", border: "1px solid rgba(245,158,11,0.2)" }}>
              <AlertTriangle size={13} style={{ display: "inline", marginRight: 6, color: "#F59E0B" }} />
              These {unmatched.length} images have no matching JSONL entry and will be skipped:{" "}
              <span style={{ fontFamily: "monospace" }}>{unmatched.slice(0, 5).map(f => f.name).join(", ")}{unmatched.length > 5 ? ` +${unmatched.length - 5} more` : ""}</span>
            </div>
          )}

          <div className="nd-table-wrap" style={{ marginBottom: 16 }}>
            <table className="nd-table" style={{ fontSize: 12 }}>
              <thead>
                <tr>
                  <th><FileImage size={12} style={{ display: "inline", marginRight: 4 }} />Filename</th>
                  <th>Book ID</th>
                  <th>Content Preview</th>
                </tr>
              </thead>
              <tbody>
                {previewSlice.map(({ file, label }, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: "monospace", fontSize: 11 }}>{file.name}</td>
                    <td style={{ fontSize: 11 }}>{label.book_id || "—"}</td>
                    <td style={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11, color: "var(--text-muted)" }}>
                      {label.content ? label.content.slice(0, 80) + (label.content.length > 80 ? "…" : "") : <em>empty</em>}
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
              <span style={{ color: "var(--text-muted)" }}>Page {previewPage} / {totalPreviewPages}</span>
              <button className="nd-btn-outline" disabled={previewPage === totalPreviewPages} onClick={() => setPreviewPage(p => p + 1)} style={{ padding: "4px 10px" }}>
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, justifyContent: "space-between" }}>
            <button className="nd-btn-outline" onClick={() => setStep(1)}>
              <ChevronLeft size={15} /> Back
            </button>
            <button
              className="nd-btn-primary"
              disabled={matched.length === 0}
              onClick={handleUpload}
              style={{ opacity: matched.length === 0 ? 0.45 : 1 }}
            >
              <CloudUpload size={15} />
              {t("datasetUpload.uploadAction", { count: matched.length.toLocaleString() })}
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 3: UPLOADING ────────────────────────────────────────────── */}
      {step === 3 && (
        <div className="nd-card" style={{ padding: "40px 36px", textAlign: "center" }}>
          <CloudUpload size={40} style={{ color: "var(--accent-violet, #A78BFA)", marginBottom: 16, animation: "ndSpin 3s linear infinite" }} />
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{t("datasetUpload.uploadingTitle")}</h2>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28 }}>
            {t("datasetUpload.doNotClose")}
          </p>

          {/* Progress bar */}
          <div style={{ width: "100%", height: 8, borderRadius: 99, background: "var(--border-color)", overflow: "hidden", marginBottom: 10 }}>
            <div style={{
              height: "100%", borderRadius: 99,
              background: "linear-gradient(90deg, var(--accent-violet, #A78BFA), var(--accent-lime, #84CC16))",
              width: `${pct}%`, transition: "width 0.4s ease",
            }} />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginBottom: 24 }}>
            <span>{progressDone.toLocaleString()} / {progressTotal.toLocaleString()} processed</span>
            <span>{pct}%</span>
          </div>

          {currentFile && (
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 20, fontFamily: "monospace" }}>
              Processing: {currentFile}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "center", gap: 24, fontSize: 13 }}>
            <div style={{ color: "var(--accent-lime, #84CC16)" }}>
              <strong>{progressUploaded.toLocaleString()}</strong> uploaded
            </div>
            <div style={{ color: "var(--text-muted)" }}>
              <strong>{progressSkipped.toLocaleString()}</strong> skipped
            </div>
            {progressFailed > 0 && (
              <div style={{ color: "#EF4444" }}>
                <strong>{progressFailed.toLocaleString()}</strong> failed
              </div>
            )}
          </div>

          {uploadError && (
            <div style={{ marginTop: 20 }}>
              <div style={{ padding: "10px 14px", borderRadius: 8, background: "rgba(239,68,68,0.08)", color: "#EF4444", fontSize: 12, marginBottom: 14 }}>
                <AlertTriangle size={13} style={{ display: "inline", marginRight: 6 }} />
                {uploadError}
              </div>
              <button className="nd-btn-outline" onClick={() => setStep(2)}>
                <RotateCcw size={14} /> Back to Preview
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
            Images are now stored in Cloudflare R2 and registered in the database.
            You can now assign image ranges to annotators.
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: 24, marginBottom: 32 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--accent-lime, #84CC16)" }}>{summary.uploaded.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Uploaded</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--text-muted)" }}>{summary.skipped.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Already existed (skipped)</div>
            </div>
            {summary.failed > 0 && (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#EF4444" }}>{summary.failed.toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Failed</div>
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
    </div>
  );
}
