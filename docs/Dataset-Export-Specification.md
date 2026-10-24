# Ground-Truth Dataset Export Specification & Problem Analysis

**Document Version:** 1.0.0  
**Project:** OCR for LLM Pre-Training (Capstone Year 3)  
**Date:** 2026-10-24  
**Author:** AI Technical Agent & Engineering Team  
**Status:** Approved for Implementation (Planning Phase)  

---

## 1. Overview & Purpose

The objective of this project is to create a high-quality, human-verified Khmer OCR dataset to support **Pre-Training and Instruction Fine-Tuning** of Large Language Models (LLMs) and Vision-Language Models (VLMs).

During the annotation workflow, human annotators review scanned book pages and correct inaccurate OCR transcriptions. Once reviewed, the platform must export this ground-truth data in a clean, consistent, and standardized **JSON Lines (`.jsonl`)** format.

This document details:
1. The **architectural and data format problems** currently present in the system.
2. The **target combined export specification** requested for downstream model training.
3. The exact **data mappings and edge case rules** required prior to writing the implementation code.

---

## 2. Analysis of Current Problems

An in-depth review of the current codebase ([adminController.js](../Backend/controller/adminController.js) and [Dashboard.jsx](../Frontend/src/pages/admin/Dashboard.jsx)) reveals several critical issues with the current export mechanism:

### Problem 1: Schema Mismatch with Downstream Training
* **Source Dataset Schema:** The raw dataset imported via `Backend/scripts/import_dataset.js` uses:
  ```json
  {"book_id": "...", "path": "./images/...", "content": "..."}
  ```
* **Current Export Schema:** The current `exportJsonl` endpoint outputs an entirely different structure:
  ```json
  {
    "image_id": "img_000001",
    "image_index": 1,
    "image_url": "images/...",
    "ground_truth_text": "...",
    "annotator_id": "...",
    "annotator_name": "...",
    "status": "completed",
    "updated_at": "..."
  }
  ```
  This divergence breaks downstream machine learning pipelines that expect standard document identifiers and direct text attributes.

### Problem 2: Loss of Book Identification (`book_id`)
* In the database, the `images` table stores `book_id` (`String @db.VarChar(100)`).
* The current `exportJsonl` function does not extract or output `book_id`. As a result, exported records lose their book contextual grouping, making it impossible to evaluate model performance by book or source domain.

### Problem 3: Loss of the Original vs. Corrected OCR Pair
* Pre-training and OCR error-correction models (such as post-OCR correction sequence-to-sequence models or Direct Preference Optimization / DPO) require **both**:
  1. The **original noisy OCR text** (`content`)
  2. The **human-corrected ground-truth** (`corrected_output`)
* Currently, the export only retains `ground_truth_text` and overwrites it directly, completely destroying the ability to compute Character Error Rate (CER) or Word Error Rate (WER) against the baseline.

### Problem 4: Image Path Inconsistency
* In the imported dataset, paths are formatted with the `./images/` prefix (e.g., `./images/655ea1ca8936848736e522f9_9.png`).
* In Cloudflare R2, keys are stored as `images/655ea1ca8936848736e522f9_9.png`.
* The current export outputs raw R2 keys or an arbitrary fallback URL (`https://storage.ocr-project.com/...`), causing file-resolution failures in local training scripts.

### Problem 5: Database Query Inefficiency (N+1 Query Pattern)
* In [adminController.js](../Backend/controller/adminController.js):
  ```javascript
  // Current inefficient 2-step fetch:
  const annotations = await prisma.annotation.findMany({ ... });
  const imageIds = annotations.map(a => a.imageId);
  const images = await prisma.image.findMany({ where: { id: { in: imageIds } } });
  ```
* Because `Annotation` maintains a direct foreign-key relation with `Image` (`image Image @relation(fields: [imageId], references: [id])`), this should be fetched in a single optimized SQL join via `include: { image: true }`.

### Problem 6: In-Memory Buffering on Large Datasets
* The current implementation loads all rows into memory and constructs one large string:
  ```javascript
  const jsonlContent = records.map(r => JSON.stringify(r)).join("\n");
  return res.status(200).send(jsonlContent);
  ```
* For thousands of images containing large paragraphs of Khmer text and HTML table markup, this creates high memory spikes and can cause Node.js heap exhaustion.

### Problem 7: Frontend Mock Preview Discrepancy
* In [Dashboard.jsx](../Frontend/src/pages/admin/Dashboard.jsx), the code preview in the export modal displays the outdated schema (`image_id`, `image_url`, `ground_truth_text`). The UI must be updated to preview the true target format.

---

## 3. Reference Formats & Target Synthesis

### Reference Format A (Original Ingest Format)
```json
{
  "book_id": "655ea1ca8936848736e522f9",
  "path": "./images/655ea1ca8936848736e522f9_9.png",
  "content": "សកម្មភាពទី១\nមេរៀនទី១: បរិវេណ អគារ..."
}
```

### Reference Format B (Evaluation / Correction Format)
```json
{
  "image": "./images/test/66e7b04c3dbbe7c3c8ba6d1c_p77.png",
  "text": "មនុស្សមិនល្អគ្រប់ដប់ទេ...",
  "corrected_output": "មនុស្សមិនល្អគ្រប់ដប់ទេ\nរៀនមើលចំណុចល្អគេឱ្យបានច្រើន។"
}
```

### Target Combined Format Specification
By combining Format A and Format B, the exported JSONL will contain exactly the **4 core attributes**:

| Attribute | Type | Description | Source in Database |
| :--- | :--- | :--- | :--- |
| `book_id` | `string` | Unique book/document identifier | `Image.bookId` |
| `path` | `string` | Relative path to local or benchmark image file | `Image.path` (normalized) |
| `content` | `string` | Original uncorrected OCR text (raw baseline) | `Image.content` |
| `corrected_output` | `string` | Verified human-annotated ground-truth text | `Annotation.correctedContent` |

#### Concrete Target Example:
```json
{"book_id": "655ea1ca8936848736e522f9", "path": "./images/655ea1ca8936848736e522f9_9.png", "content": "<h>សកម្មភាពទី១</h>\nមេរៀនទី១: បរិវេណ អគារ សួនជីវចម្រុះ\n<table><tr><td>ពាក្យពិបាក</td><td>និយមន័យ</td></tr><tr><td>មិត្តភក្តិ</td><td>អ្នកដែលរាប់អានជិតស្និទ្ធ</td></tr></table>", "corrected_output": "<h>សកម្មភាពទី១</h>\nមេរៀនទី១: បរិវេណ អគារ សួនជីវចម្រុះ\n<table><tr><td>ពាក្យពិបាក</td><td>និយមន័យ</td></tr><tr><td>មិត្តភក្តិ</td><td>អ្នកដែលរាប់អានស្រឡាញ់គ្នាជិតស្និទ្ធ</td></tr></table>"}
```

---

## 4. Confirmed Business Logic & Edge Case Handling Rules

Based on user verification and requirements alignment, the export pipeline adheres to the following confirmed rules:

1. **Fallback for `corrected_output`**:
   * If an image was marked `COMPLETED` without modification (meaning the initial OCR was already 100% accurate) or `correctedContent` is empty/null, `corrected_output` **falls back to the original `content`**.
   * Formula:
     $$\text{corrected\_output} = \text{Annotation.correctedContent} \parallel \text{Image.content} \parallel \text{""}$$
   * **Result:** `corrected_output` is never null or empty if `content` exists.

2. **Path Normalization**:
   * The database stores `path` as `images/<filename>` (the R2 object key) or `./images/<filename>`.
   * **Rule:** The exporter **always normalizes** paths to start with `./images/<filename>`:
     ```javascript
     const fileName = path.basename(img.path);
     const normalizedPath = `./images/${fileName}`;
     ```

3. **Export Scope & Status Filtering**:
   * In the Admin Dashboard modal, the default filter is **`COMPLETED` only** (recommended for clean ground truth).
   * Admins retain the dropdown option to select **`ALL`** (which includes pending/in-progress images, with `corrected_output` falling back to `content`).

4. **Structural & Formatting Fidelity (Strict Raw Preservation)**:
   * Khmer documents frequently contain complex visual layouts: boxed sections, tables, headers, and indented lists.
   * **Rule — Zero Stripping or Alteration:** Both `content` and `corrected_output` must preserve **100% of their raw characters and markup exactly as entered**:
     * **Table Elements:** `<table>`, `<tr>`, `<td>`, `<br>`, `rowspan`, `colspan` representing boxed text, forms, and data tables.
     * **Heading / Emphasis Tags:** Custom markup such as `<h>`, `</h>`, or bold markers.
     * **Whitespace & Indentation:** Literal spaces, tab characters (`\t`), multiple consecutive spaces, carriage returns (`\r`), and newline breaks (`\n`) must **never be trimmed, collapsed, or sanitized**.
   * **Serialization Rule:** The exporter relies solely on standard `JSON.stringify()` to escape special characters (`\n` $\rightarrow$ `\n`, `\t` $\rightarrow$ `\t`, `"` $\rightarrow$ `\"`). This ensures each JSONL entry remains strictly on a single line while retaining bit-level fidelity upon parsing by training pipelines.

5. **Unicode & Character Encoding**:
   * Content must be written using pure `UTF-8` with no lossy ASCII transliteration or character replacement.
   * HTTP header must explicitly declare:
     ```http
     Content-Type: application/x-jsonlines; charset=utf-8
     ```

6. **Deduplication Logic**:
   * If deduplication is enabled in admin settings, only the latest completed record per `image_id` / `path` should be exported.

---

## 5. End-to-End Export Execution Flow

The following details the full architectural lifecycle from the moment an administrator initiates an export to when the `.jsonl` dataset file is written to disk on their local machine.

### 5.1 Architecture & Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin (Browser)
    participant UI as React Frontend (Dashboard.jsx)
    participant Auth as Auth Middleware (JWT & Role)
    participant API as Express Controller (adminController.js)
    participant DB as PostgreSQL (Supabase / Prisma)

    Admin->>UI: 1. Clicks "Export JSONL" in Dashboard
    UI-->>Admin: Opens Export Modal (Filters: Scope, Annotator, Deduplicate)
    Admin->>UI: 2. Clicks "Download .jsonl File"
    
    UI->>Auth: GET /api/admin/export-jsonl?status=COMPLETED&annotatorId=ALL&deduplicate=true
    Note over UI,Auth: Header includes credentials (JWT HTTP-only cookie)
    
    Auth->>Auth: Verifies JWT token & checks role == "ADMIN"
    Auth->>API: Forwards request to exportJsonl()
    
    API->>DB: prisma.annotation.findMany({ where, include: { image: true } })
    DB-->>API: Returns completed annotations paired with image records
    
    Note over API: Data Processing Pipeline:<br/>1. Normalize path to ./images/...<br/>2. Keep raw content, tables & tags<br/>3. corrected_output = annotation || content<br/>4. Deduplicate by image ID if toggled<br/>5. Serialize each line via JSON.stringify()
    
    API-->>UI: Sends response (application/x-jsonlines; charset=utf-8)
    
    Note over UI: Browser File Assembly:<br/>1. Converts response into Blob<br/>2. Generates temporary Blob URL<br/>3. Creates invisible <a> tag and clicks it
    
    UI-->>Admin: Triggers file download: "khmer_ocr_groundtruth_YYYY-MM-DD.jsonl"
    UI-->>Admin: Shows green toast notification & closes modal
```

### 5.2 Technical Phase Breakdown

#### Phase 1: Client Modal Interaction
1. In [Dashboard.jsx](../Frontend/src/pages/admin/Dashboard.jsx), the admin clicks **Export JSONL** (located in the top bar and quick action panels).
2. The `isExportJsonlOpen` state triggers the export configuration modal.
3. The admin selects their desired export criteria:
   * **Status Scope**: `COMPLETED` (default) or `ALL`.
   * **Annotator Filter**: `ALL` (default) or a specific annotator user.
   * **Deduplication**: Toggle ON/OFF to guarantee only one record per unique image index.
4. The admin reviews the live schema preview box and clicks **Download .jsonl File**.

#### Phase 2: Secure Network Dispatch
1. The frontend helper [handleExportJSONL](../Frontend/src/pages/admin/Dashboard.jsx) compiles the query parameters (`status`, `annotatorId`, `deduplicate`).
2. An authenticated HTTP request is dispatched with `responseType: "blob"`:
   ```javascript
   const res = await api.get(`/admin/export-jsonl?${params.toString()}`, {
     responseType: "blob"
   });
   ```
3. The request routes to [adminRoutes.js](../Backend/routes/adminRoutes.js) through two middlewares:
   * `authenticate`: Decodes the secure HTTP-only JWT cookie.
   * `authorize("ADMIN")`: Blocks non-admin users from accessing or scraping dataset dumps.

#### Phase 3: Database Query & Data Transformation Pipeline
1. [adminController.js](../Backend/controller/adminController.js) (`exportJsonl`) translates query parameters into a Prisma `where` clause.
2. An optimized query fetches annotations and parent images in a single join:
   ```javascript
   const annotations = await prisma.annotation.findMany({
     where,
     include: { image: true },
     orderBy: { imageId: "asc" }
   });
   ```
3. Each record is processed through the data pipeline:
   * **`book_id`**: Extracted directly from `image.bookId`.
   * **`path`**: Normalized to always start with `./images/<filename>`.
   * **`content`**: Raw baseline OCR text with all tables and tags intact.
   * **`corrected_output`**: Ground truth text (falls back to `content` if unedited).
4. Deduplication is performed against image indices if selected.
5. Each object is serialized via `JSON.stringify()`, converting internal newlines into escaped `\n` characters so each record occupies strictly one line.

#### Phase 4: HTTP Transport & Response Headers
The backend sets the standard JSON Lines MIME headers and streams the output:
```http
HTTP/1.1 200 OK
Content-Type: application/x-jsonlines; charset=utf-8
Content-Disposition: attachment; filename="khmer_ocr_groundtruth_YYYY-MM-DD.jsonl"
```

#### Phase 5: Client-Side Blob Reconstruction & Native Download
1. Axios receives the binary stream as a browser `Blob` object:
   ```javascript
   const blob = new Blob([res.data], { type: "application/x-jsonlines;charset=utf-8;" });
   const url = URL.createObjectURL(blob);
   ```
2. A temporary anchor tag (`<a>`) is created in memory with the `download` attribute and clicked programmatically:
   ```javascript
   const link = document.createElement("a");
   link.href = url;
   link.setAttribute("download", `khmer_ocr_groundtruth_${new Date().toISOString().slice(0, 10)}.jsonl`);
   document.body.appendChild(link);
   link.click();
   document.body.removeChild(link);
   URL.revokeObjectURL(url);
   ```
3. The browser saves the `.jsonl` file directly to the user's Downloads directory.
4. The modal closes, and a success toast notification confirms the completed export.

---

## 6. Implementation Reference

For the step-by-step technical execution tasks, code diff specifications, and testing checklists, refer to the dedicated plan document:

👉 **[plans/Dataset-Export-Implementation-Plan.md](plans/Dataset-Export-Implementation-Plan.md)**

