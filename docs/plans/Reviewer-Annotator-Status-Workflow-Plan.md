# Implementation Plan: 2-Tab Workflow & Status Alignment

**Document Version:** 1.0  
**Target Date:** October 27, 2026  
**Scope:** Frontend (Reviewer & Annotator) + Backend (`imageController.js`)

---

## 1. Overview & Objective

Currently, the Reviewer sidebar displays **4 cramped buttons** (`All`, `Pending`, `Approved`, `Revision`) within a narrow ~280px sidebar, causing visual clutter and tiny click targets. Furthermore, the relationship between annotator saves and reviewer queues needs clear separation.

### Goals:
1. **Reviewer Sidebar:** Simplify from 4 buttons to **2 dedicated workflow tabs**:
   * **`To Review`**: Displays only images that the annotator has finished and saved (**`COMPLETED` / `SAVED`**).
   * **`Reviewed`**: Displays only images that have been finalized and accepted (**`APPROVED`**).
2. **Annotator Sidebar:** Align the 2 existing tabs:
   * **`Unsaved`**: Displays images requiring annotator action (**`PENDING`** and **`NEEDS_REVISION`**).
   * **`Saved`**: Displays finished images (**`SAVED` / `COMPLETED`** and **`APPROVED`**).
3. **Index-Only Search / Filter:**
   * Search in the Reviewer sidebar will filter **strictly by sequential Image Index (`id`)** (e.g. typing `102`, `#102`, or `Image 102`).
   * Eliminate loose text/OCR substring search to keep review navigation fast, exact, and predictable.
4. **Status Decoupling:**
   * Keep **`COMPLETED`** in PostgreSQL / Prisma schema (prevents risky database migrations and avoids breaking JSONL dataset exports).
   * Render **`SAVED`** in the UI whenever `status === 'COMPLETED'`.

---

## 2. Complete Lifecycle Workflow

```mermaid
flowchart TD
    A[Image Imported / Assigned] -->|Status: PENDING| B[Annotator Unsaved Queue]
    B -->|Annotator edits & clicks Save| C[Status: COMPLETED / UI: SAVED]
    C -->|Appears in| D[Annotator Saved Queue]
    C -->|Enters| E[Reviewer To Review Queue]

    E -->|Reviewer reviews image| F{Reviewer Decision}
    F -->|Approve| G[Status: APPROVED]
    G -->|Enters| H[Reviewer Reviewed Queue]
    G -->|Remains in| D

    F -->|Request Revision with Notes| I[Status: NEEDS_REVISION]
    I -->|Leaves Reviewer Queue & returns to| B
    B -->|Annotator sees Notes, fixes & Saves| C
```

---

## 3. Queue & Tab Definition Matrix

| Page | Tab Name | Filter Key | Images Included (DB Status) | UI Badges Displayed |
| :--- | :--- | :--- | :--- | :--- |
| **Reviewer** | **`To Review`** | `to_review` | `status: "COMPLETED"` | `SAVED` |
| **Reviewer** | **`Reviewed`** | `reviewed` | `status: "APPROVED"` | `APPROVED` |
| **Annotator** | **`Unsaved`** | `unsaved` | `status: "PENDING"`, `status: "NEEDS_REVISION"`, or no record | `PENDING`, `NEEDS REVISION` |
| **Annotator** | **`Saved`** | `saved` | `status: "COMPLETED"`, `status: "APPROVED"` | `SAVED`, `APPROVED` |

---

## 4. Step-by-Step Implementation Steps

### Step 1: Backend Reviewer Query ([imageController.js](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/imageController.js))

Update `getAssignedReviewImages`:
1. **Filter Handling:**
   ```javascript
   if (filter === "reviewed") {
     whereCondition.annotation = { status: "APPROVED" };
   } else {
     // default: "to_review"
     whereCondition.annotation = { status: "COMPLETED" };
   }
   ```
2. **Strict Index-Only Search Query:**
   Filter strictly by sequential image index (`id`), discarding loose text substring matches:
   ```javascript
   if (search) {
     const indexMatch = search.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
     const exactIndex = indexMatch ? parseInt(indexMatch[1], 10) : null;
     if (exactIndex !== null) {
       whereCondition = {
         AND: [whereCondition, { id: exactIndex }],
       };
     } else {
       // Non-numeric search query returns 0 items (strict index only)
       whereCondition = {
         AND: [whereCondition, { id: -1 }],
       };
     }
   }
   ```
3. **Stats Calculation:**
   Query exact counts within the assigned ranges:
   ```javascript
   const [toReviewCount, reviewedCount] = await Promise.all([
     prisma.annotation.count({
       where: {
         image: baseWhere,
         status: "COMPLETED",
       },
     }),
     prisma.annotation.count({
       where: {
         image: baseWhere,
         status: "APPROVED",
       },
     }),
   ]);

   // Return stats: { total: totalStatsCount, toReview: toReviewCount, reviewed: reviewedCount }
   ```

### Step 2: Backend Annotator Query ([imageController.js](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/imageController.js))

Update `getMyAssignedImages`:
1. **Filter Handling:**
   * **`saved` filter:**
     ```javascript
     whereCondition = {
       AND: [
         { OR: rangeConditions },
         { annotation: { status: { in: ["COMPLETED", "APPROVED"] } } },
       ],
     };
     ```
   * **`unsaved` filter:**
     ```javascript
     whereCondition = {
       AND: [
         { OR: rangeConditions },
         {
           OR: [
             { annotation: null },
             { annotation: { status: { in: ["PENDING", "NEEDS_REVISION"] } } },
           ],
         },
       ],
     };
     ```
2. **Stats Calculation:**
   Count images matching `{ in: ["COMPLETED", "APPROVED"] }` as `completed`, and remaining as `unsaved`.

---

### Step 3: Frontend Reviewer ([Reviewer.jsx](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/reviewer/Reviewer.jsx))

1. **Initial State:**
   Set initial `filter` state to `'to_review'`.
2. **Search Input Placeholder & Quick Index Jump:**
   Update the search input to be explicit:
   ```jsx
   <input
     type="text"
     className="reviewer-search-input"
     placeholder="Search by index (e.g. #102)..."
     value={searchQuery}
     onChange={(e) => setSearchQuery(e.target.value)}
   />
   ```
3. **Replace 4 Tabs with 2 Tabs:**
   ```jsx
   <div className="reviewer-filter-tabs">
     <button
       type="button"
       className={`reviewer-filter-btn ${filter === 'to_review' ? 'active' : ''}`}
       onClick={() => setFilter('to_review')}
     >
       To Review ({stats.toReview ?? 0})
     </button>
     <button
       type="button"
       className={`reviewer-filter-btn ${filter === 'reviewed' ? 'active' : ''}`}
       onClick={() => setFilter('reviewed')}
     >
       Reviewed ({stats.reviewed ?? 0})
     </button>
   </div>
   ```
3. **Status Badge Helper:**
   Add a consistent status mapper:
   ```javascript
   const getStatusBadge = (status) => {
     switch (status) {
       case 'COMPLETED':
         return { label: 'SAVED', className: 'saved' };
       case 'APPROVED':
         return { label: 'APPROVED', className: 'approved' };
       case 'NEEDS_REVISION':
         return { label: 'NEEDS REVISION', className: 'needs_revision' };
       default:
         return { label: 'PENDING', className: 'pending' };
     }
   };
   ```
4. **Card & Header Rendering:**
   Use `{badge.label}` and `{badge.className}` on both the sidebar card list and the active preview header.

---

### Step 4: Frontend Styling ([Reviewer.css](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/reviewer/Reviewer.css))

1. **Two-Column Tab Bar:**
   ```css
   .reviewer-filter-tabs {
     display: grid;
     grid-template-columns: 1fr 1fr;
     gap: 6px;
     background: var(--page);
     padding: 3px;
     border-radius: 7px;
     border: 1px solid var(--line-subtle);
   }

   .reviewer-filter-btn {
     padding: 6px 0;
     font-size: 11.5px;
     font-weight: 500;
     border-radius: 5px;
     /* smooth hover & active elevation */
   }
   ```
2. **Status Pill Styles:**
   Add `.rev-status-pill.saved` styling (soft green or subtle emerald) distinct from `.rev-status-pill.pending`.

---

## 5. Verification Checklist

- [ ] **Tab Switching:** Reviewer can toggle between `To Review` and `Reviewed`.
- [ ] **Saved Item Presence:** When an annotator saves an image, it appears in Reviewer's `To Review` tab with the badge `SAVED`.
- [ ] **Approval Transition:** Clicking **Approve** moves the image from `To Review` to `Reviewed` with the badge `APPROVED`.
- [ ] **Revision Transition:** Clicking **Request Revision** removes the image from `To Review` and pushes it into the Annotator's `Unsaved` tab with the badge `NEEDS REVISION`.
- [ ] **Re-submission:** When the annotator edits and saves the revision, it re-enters the Reviewer's `To Review` tab.
- [ ] **Database Integrity:** Postgres `AnnotationStatus` enum remains untouched with zero migration risks.
