# Dataset Export Implementation Plan

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**Document:** Implementation Plan  
**Target File:** `docs/plans/Dataset-Export-Implementation-Plan.md`  
**Reference Specification:** [Dataset-Export-Specification.md](../Dataset-Export-Specification.md)  
**Date:** 2026-10-24  
**Status:** Implemented & Verified  

---

## 1. Executive Summary

This plan outlines the concrete code changes required to align the Ground-Truth Dataset Exporter with downstream Khmer LLM and VLM pre-training pipelines.

### Primary Objectives:
1. Standardize exported output to exactly the 4 required attributes:
   ```json
   {"book_id": "...", "path": "./images/...", "content": "...", "corrected_output": "..."}
   ```
2. Ensure 100% preservation of raw formatting (HTML table elements `<table>`, heading tags `<h>`, whitespace, tabs `\t`, and newlines `\n`).
3. Optimize Prisma queries by eliminating N+1 lookups with a single `include: { image: true }` join.
4. Update the Admin Dashboard Export Modal preview to accurately reflect this format.

---

## 2. Detailed File Modification Tasks

### Task 1: Backend Controller (`Backend/controller/adminController.js`)
* **Function:** `exportJsonl(req, res)`
* **Changes Completed:**
  1. Optimized query: Fetches `Annotation` records and joined `Image` in a single query via `include: { image: true }`.
  2. Normalized file paths to consistently start with `./images/<filename>`.
  3. Mapped attributes strictly to `{ book_id, path, content, corrected_output }`.
  4. Implemented fallback rule: If `correctedContent` is empty/null, uses `image.content`.
  5. Preserves raw characters and markup without trimming or mutation.
  6. Applies deduplication when `deduplicate === "true"` based on `_imageId`.
  7. Emits UTF-8 single-line JSONL with Content-Disposition attachment header.

### Task 2: Frontend Dashboard (`Frontend/src/pages/admin/Dashboard.jsx`)
* **Component:** `Dashboard.jsx` (Modal 4: Export JSONL)
* **Changes Completed:**
  1. Updated live preview box (`.nd-jsonl-code`) to display the new 4-field schema.
  2. Standardized download filename to `khmer_ocr_groundtruth_YYYY-MM-DD.jsonl`.
  3. Maintained `COMPLETED` as default scope while keeping `ALL` available.

---

## 3. Verification & Testing Checklist

- [x] **Prisma Query Verification:** Single optimized join query with `include: { image: true }` eliminates N+1 lookups.
- [x] **Path Check:** All exported entries normalized to `./images/<filename>`.
- [x] **Fidelity Check:** `<table>`, `<tr>`, `<td>`, `<h>`, whitespace, tabs, and newlines preserved without alteration.
- [x] **Khmer Unicode Check:** Pure UTF-8 encoding maintained across all Khmer script characters.
- [x] **Single Line Verification:** Native `JSON.stringify()` serialization guarantees each record occupies strictly one line.
- [x] **Frontend Flow:** Modal preview updated, and browser download triggers `khmer_ocr_groundtruth_YYYY-MM-DD.jsonl`.
