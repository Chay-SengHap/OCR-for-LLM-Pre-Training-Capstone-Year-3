# Implementation Plan: Replace "Active Team" Metric with "Reviewed" Statistic

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Target Files:**
- Backend:
  - `Backend/controller/adminController.js` (`getOverviewData` & `getOverview`)
  - `Backend/controller/imageController.js` (WebSocket broadcast on review decisions)
- Frontend:
  - `Frontend/src/pages/admin/Dashboard.jsx` (Metric state, calculations & stat card)
  - `Frontend/src/pages/admin/components/tabs/OverviewTab.jsx` (Modular overview tab card)
  - `Frontend/src/pages/admin/data/mockData.js` (Fallback and mock overview stats)
  - `Frontend/src/locales/en.json` & `Frontend/src/locales/km.json` (i18n translation strings)
**Status:** Completed (Implemented & Verified)  
**Date:** October 27, 2026  

---

## 1. Overview & Context

In the Admin Dashboard Overview screen, the top statistics row currently displays 4 metric cards:

```
┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐
│   Total Dataset    │  │     Completed      │  │    Pending Work    │  │    Active Team     │
│       6,000        │  │         13         │  │       5,987        │  │         6          │
│ Standard printed   │  │ 0.2% of full       │  │ Images awaiting    │  │ 6 total annotators │
│ Khmer images       │  │ training corpus    │  │ text correction    │  │ onboarded          │
└────────────────────┘  └────────────────────┘  └────────────────────┘  └────────────────────┘
                                                                                  ▲
                                                                                  │
                                                                   [ TO BE REPLACED WITH ]
                                                                                  │
                                                                                  ▼
                                                                        ┌────────────────────┐
                                                                        │      Reviewed      │
                                                                        │         X          │
                                                                        │ Y% of completed    │
                                                                        │ work approved      │
                                                                        └────────────────────┘
```

### The Problem
- The **"Active Team"** (6 active annotators) metric is redundant on the top summary row because the full team management, annotator list, assignment counts, and individual progress bars are already prominently displayed immediately below in the "Annotator Progress" chart, the "Annotator Team" section, and the dedicated "Annotators" tab.
- With the introduction of the **Peer Review Workflow** (`To Review` ➔ `Reviewed` / `APPROVED` vs `NEEDS_REVISION`), there is no high-level executive metric on the Overview tab showing how much of the completed transcription dataset has actually undergone peer review and quality verification.

### The Objective
Replace the **"Active Team"** card on the Overview dashboard with a **"Reviewed"** metric card that accurately reflects verified, high-quality Khmer transcriptions ready for LLM pre-training.

---

## 2. Review Data Model & Calculation Logic

### 2.1 Database Status Lifecycle
In the Prisma schema (`prisma/schema.prisma`):
- `AnnotationStatus`: `PENDING` ➔ `IN_PROGRESS` ➔ `COMPLETED` ➔ `APPROVED` | `NEEDS_REVISION`
- When an annotator saves an image: `status = "COMPLETED"`, `correctedAt` is set.
- When a reviewer reviews an image:
  - If approved: `status = "APPROVED"`, `reviewerId` is set, `reviewedAt = new Date()`.
  - If revision requested: `status = "NEEDS_REVISION"`, `reviewerId` is set, `reviewNotes` recorded, `reviewedAt = new Date()`.

```mermaid
flowchart LR
    A[Image in DB] -->|Annotator saves| B[Status: COMPLETED]
    B -->|Peer Reviewer reviews| C{Review Decision}
    C -->|Approved| D[Status: APPROVED]
    C -->|Needs Revision| E[Status: NEEDS_REVISION]
    
    subgraph "Counted as Reviewed"
        D
        E
    end
    subgraph "Ready for LLM Training"
        D
    end
```

### 2.2 Metric Definitions

1. **Reviewed Count (`reviewedImages`):**
   - **Primary Metric:** Count of annotations with `status: "APPROVED"` (or total reviewed: `{ status: { in: ["APPROVED", "NEEDS_REVISION"] } }` / `reviewedAt: { not: null }`).
   - **Recommended Display:** Focus on **`APPROVED`** images (or provide total reviewed with approved breakdown) because the goal of the capstone is high-precision ground-truth data for LLM pre-training.
2. **Reviewed Subtitle Options:**
   - **Option A (Percentage of Completed):**  
     `${reviewPercentage}% of completed annotations approved`  
     *Calculation:* `(approvedImages / completedImages) * 100`
   - **Option B (Quality Split):**  
     `${approvedCount} approved · ${revisionCount} revisions`
   - **Option C (Corpus Milestone):**  
     `${reviewedPercentage}% of full training corpus verified`
   
   *(Option A is recommended as it directly mirrors the "Completed: X% of full training corpus" card).*

### 2.3 Critical Data Integrity Rule (Completed Images Calculation)
In `Backend/controller/adminController.js`:
Currently, `totalCompleted` is queried as:
```javascript
// Existing query:
prisma.annotation.count({ where: { status: "COMPLETED" } })
```
> [!WARNING]
> When a reviewer approves an annotation, its status transitions from `"COMPLETED"` to `"APPROVED"`. If `completedImages` only checks `status: "COMPLETED"`, approved images would vanish from the completed count!  
> **Fix:** Update completed count query to:
> ```javascript
> prisma.annotation.count({
>   where: { status: { in: ["COMPLETED", "APPROVED"] } }
> })
> ```

---

## 3. Step-by-Step Implementation Guide

### Phase 1: Backend Controller Updates

#### 1.1 Update `getOverviewData` in `Backend/controller/adminController.js`
Extend `getOverviewData()` to fetch review counts alongside existing dataset counts:

```javascript
export async function getOverviewData() {
  const [
    totalImagesInDb,
    completedOnlyCount,
    approvedCount,
    revisionCount,
    totalAnnotations,
    activeAnnotatorsCount,
    assignments,
  ] = await Promise.all([
    prisma.image.count(),
    prisma.annotation.count({ where: { status: "COMPLETED" } }),
    prisma.annotation.count({ where: { status: "APPROVED" } }),
    prisma.annotation.count({ where: { status: "NEEDS_REVISION" } }),
    prisma.annotation.count(),
    prisma.user.count({ where: { role: "ANNOTATOR", isActive: true } }),
    prisma.assignment.findMany({
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      }
    })
  ]);

  const totalImages = totalImagesInDb > 0 ? totalImagesInDb : TOTAL_DATASET_IMAGES;
  
  // Total completed includes both awaiting-review (COMPLETED) and verified (APPROVED)
  const completedImages = completedOnlyCount + approvedCount;
  const pendingImages = Math.max(0, totalImages - completedImages);
  const overallProgress = totalImages > 0 
    ? Number(((completedImages / totalImages) * 100).toFixed(1)) 
    : 0;

  // Review statistics
  const reviewedImages = approvedCount; // or approvedCount + revisionCount
  const reviewedTotal = approvedCount + revisionCount;
  const reviewedProgress = completedImages > 0
    ? Number(((approvedCount / completedImages) * 100).toFixed(1))
    : 0;

  return {
    totalImages,
    totalImagesInDb,
    completedImages,
    pendingImages,
    activeAnnotators: activeAnnotatorsCount,
    overallProgress,
    totalAssignments: assignments.length,
    // New Review Fields
    reviewedImages,
    approvedImages: approvedCount,
    revisionImages: revisionCount,
    reviewedTotal,
    reviewedProgress,
  };
}
```

#### 1.2 Real-time WebSocket Broadcast in `Backend/controller/imageController.js`
In `saveReviewDecision()`:
Ensure that saving a review decision broadcasts an updated overview payload so the admin dashboard refreshes in real-time without needing a manual page reload:

```javascript
// Inside saveReviewDecision after saving annotation:
try {
  const io = req.app.get("io");
  if (io) {
    // Broadcast specific review event
    io.emit("review_decision_saved", { imageId: imgId, decision, reviewerId: userId });
    
    // Broadcast refreshed overview statistics
    const updatedOverview = await getOverviewData();
    io.emit("admin_overview_updated", updatedOverview);
  }
} catch (sockErr) {
  console.warn("Socket broadcast error:", sockErr.message);
}
```

---

### Phase 2: Frontend Dashboard & OverviewTab Updates

#### 2.1 Update `Frontend/src/pages/admin/Dashboard.jsx`

1. **Derive Review Metrics from `overviewStats`:**
   ```javascript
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
   ```

2. **Replace the 4th Card in the JSX (around lines 887–903):**
   ```jsx
   {/* Replace "Active Team" card with "Reviewed" */}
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
         <small>
           {reviewedProgressPercentage}% of completed work approved
         </small>
       </>
     )}
   </div>
   ```

3. **Pass Props to `OverviewTab` (around lines 960–980):**
   ```jsx
   <OverviewTab
     totalDatasetImages={totalDatasetImages}
     uniqueCompletedImages={uniqueCompletedImages}
     pendingImages={pendingImages}
     overallProgressPercentage={overallProgressPercentage}
     reviewedImages={reviewedImages}
     reviewedProgressPercentage={reviewedProgressPercentage}
     activeAnnotatorsCount={activeAnnotatorsCount}
     annotators={annotators}
     assignments={assignments}
     ...
   />
   ```

#### 2.2 Update `Frontend/src/pages/admin/components/tabs/OverviewTab.jsx`

1. **Accept New Props:**
   ```javascript
   export default function OverviewTab({
     totalDatasetImages,
     uniqueCompletedImages,
     pendingImages,
     overallProgressPercentage,
     reviewedImages = 0,
     reviewedProgressPercentage = 0,
     activeAnnotatorsCount,
     annotators,
     ...
   })
   ```

2. **Replace 4th `MetricCard` (lines 74–79):**
   ```jsx
   {/* Old:
   <MetricCard
     label="Active Team"
     value={String(activeAnnotatorsCount)}
     subtitle={`${annotators.length} total annotators onboarded`}
   />
   */}
   
   {/* New: */}
   <MetricCard
     label="Reviewed"
     value={reviewedImages.toLocaleString()}
     subtitle={`${reviewedProgressPercentage}% of completed work approved`}
   />
   ```

---

### Phase 3: Mock Data & Localization

#### 3.1 Update `Frontend/src/pages/admin/data/mockData.js`
Add `reviewedImages: 0` and `reviewedProgress: 0` to `mockOverview` (or sample mock values) to keep local frontend testing consistent if backend is offline.

#### 3.2 Update Localization Files
- `Frontend/src/locales/en.json`:
  ```json
  "dashboard": {
    "reviewed": "Reviewed",
    "reviewedSubtitle": "{{percent}}% of completed work approved",
    ...
  }
  ```
- `Frontend/src/locales/km.json`:
  ```json
  "dashboard": {
    "reviewed": "បានផ្ទៀងផ្ទាត់",
    "reviewedSubtitle": "{{percent}}% នៃការងារដែលបានបញ្ចប់ត្រូវបានអនុម័ត",
    ...
  }
  ```

---

## 4. Visual Comparison

| Element | Current ("Active Team") | Proposed ("Reviewed") |
| :--- | :--- | :--- |
| **Card Header / Label** | `Active Team` | `Reviewed` |
| **Primary Value** | `6` (active count) | `X` (e.g., `12` approved images) |
| **Subtitle Text** | `6 total annotators onboarded` | `XX.X% of completed work approved` |
| **Information Value** | Redundant with chart & team list | Essential for LLM pre-training quality readiness |

---

## 5. Verification & Test Plan

1. **Database Query Verification:**
   - Run a test script or Prisma query to verify count of `status: "APPROVED"` vs `status: "COMPLETED"`.
   - Confirm that total completed images equals `COMPLETED + APPROVED`.
2. **API Endpoint Test:**
   - Execute `GET /api/admin/overview`.
   - Ensure payload contains `reviewedImages`, `approvedImages`, `revisionImages`, and `reviewedProgress`.
3. **UI Appearance Test:**
   - Check `http://localhost:5173/admin` in both Dark and Light themes.
   - Confirm card layout retains exact 4-column desktop grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`).
   - Check loading skeleton alignment.
4. **Real-time Synchronization Test:**
   - Log into Reviewer workspace in one browser window.
   - Click **Approve** on an image.
   - Verify the Admin Dashboard in another window increments the **Reviewed** count immediately via WebSocket.
