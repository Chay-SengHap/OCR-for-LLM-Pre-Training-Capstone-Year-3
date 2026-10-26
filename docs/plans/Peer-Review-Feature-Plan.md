# Optional Peer Review Feature Specification & Implementation Plan

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Document:** Admin-Assigned Optional Peer Review Architecture (No Role Expansion)  
**File Location:** `docs/plans/Peer-Review-Feature-Plan.md`  
**Status:** Approved Specification  
**Branch:** `reviewerFeature`  

---

## 1. Executive Summary & Core Requirements

This specification defines the architecture and implementation for an **Admin-Assigned Optional Peer Review** feature in the Khmer OCR Ground-Truth Annotation platform.

### Core Architectural Principles
1. **No New User Roles (Role Reusability):**
   - No separate `REVIEWER` account role is required. All students/contributors operate under the standard `ANNOTATOR` role, managed by `ADMIN`.
   - Any annotator can carry out primary transcription on their own assigned batches, and can also be assigned by an Admin to review another annotator's finished work.
2. **Review is Strictly Optional (Non-Blocking):**
   - An annotator's completed annotations are valid ground truth by default.
   - Admin optionally chooses whether to assign another annotator to verify a completed batch. If no review is assigned, the data can be exported directly for LLM pre-training.
3. **No Duplicate Review Indices (Zero Overlap Enforcement):**
   - Just as primary annotations cannot overlap across annotators, **an image index cannot be assigned to more than one review assignment**.
   - If Image range `1–250` is assigned to Annotator B for review, no other annotator can be assigned any overlapping subset of `1–250` for review.
4. **Strict Self-Review Prohibition:**
   - The system mathematically blocks self-review: `reviewerId !== annotatorId`. An annotator cannot review work they annotated themselves.
5. **Zero Design Disruption to Annotator Workspace:**
   - The design, layout, canvas controls, shortcuts, and styling in [`Annotator.jsx`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx) and [`Annotator.css`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.css) **must remain 100% unchanged**.
   - Reviewing tasks are accessed via a dedicated route (`/reviewer`) or a non-intrusive topbar link.

---

## 2. End-to-End Workflow & State Lifecycle

```
┌────────────────────────────────────────────────────────────────────────┐
│                   PRIMARY ANNOTATION (Existing)                        │
│ Annotator A transcribes assigned image range (e.g., #1 – #500).        │
│ Annotations are saved with status: COMPLETED.                          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     ADMIN INSPECTION & DECISION                        │
│ Admin sees Annotator A has completed images in range #1 – #500.        │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
           [OPTION 1: NO REVIEW]            [OPTION 2: ASSIGN REVIEW]
                    │                                │
                    ▼                                ▼
┌────────────────────────────────────────┐  ┌────────────────────────────────────────┐
│ DIRECT EXPORT READY                    │  │ ADMIN CREATES REVIEW ASSIGNMENT        │
│ Images with status: COMPLETED are      │  │ • Target Annotator: Annotator A        │
│ valid for LLM Pre-Training export.     │  │ • Assigned Reviewer: Annotator B       │
│                                        │  │ • Range: #1 – #500 (No duplicate index)│
└────────────────────────────────────────┘  └───────────────────┬────────────────────┘
                                                                │
                                                                ▼
                                            ┌────────────────────────────────────────┐
                                            │ REVIEW WORKSPACE (/reviewer)           │
                                            │ Annotator B inspects Annotator A's work│
                                            └───────┬────────────────────────┬───────┘
                                                    │                        │
                                     [Clicks APPROVE]       [Clicks REQUEST REVISION]
                                                    │                        │
                                                    ▼                        ▼
                                     ┌─────────────────────┐  ┌──────────────────────┐
                                     │ status: APPROVED    │  │ status:              │
                                     │ Ground-truth locked │  │ NEEDS_REVISION       │
                                     │ with reviewer ID.   │  │ Notes returned to    │
                                     │                     │  │ Annotator A to fix.  │
                                     └─────────────────────┘  └──────────────────────┘
```

---

## 3. Database Schema Design (Prisma)

### Target File: [`Backend/prisma/schema.prisma`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma)

### 3.1 New `ReviewAssignment` Model
A dedicated table specifically for peer reviews keeps primary annotation index bounds clean and enforces the non-overlap rule for reviews independently:

```prisma
model ReviewAssignment {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  startIndex  Int      @map("start_index")
  endIndex    Int      @map("end_index")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  annotatorId String   @map("annotator_id") @db.Uuid  // Original annotator whose work is being reviewed
  reviewerId  String   @map("reviewer_id") @db.Uuid   // Peer annotator assigned to review
  creatorId   String   @map("creator_id") @db.Uuid    // Admin who authorized the assignment

  annotator   User     @relation("PeerAnnotator", fields: [annotatorId], references: [id], onDelete: Restrict)
  reviewer    User     @relation("PeerReviewer", fields: [reviewerId], references: [id], onDelete: Restrict)
  creator     User     @relation("PeerReviewCreator", fields: [creatorId], references: [id], onDelete: Restrict)

  status      String   @default("ACTIVE") // "ACTIVE" | "COMPLETED"

  @@index([reviewerId])
  @@index([annotatorId])
  @@index([startIndex, endIndex])
  @@map("review_assignments")
}
```

### 3.2 Additions to `User` & `Annotation` Models
```prisma
model User {
  // Existing fields...

  // Peer review relations
  peerAnnotationsToReview ReviewAssignment[] @relation("PeerReviewer")
  reviewsReceived         ReviewAssignment[] @relation("PeerAnnotator")
  reviewsCreated          ReviewAssignment[] @relation("PeerReviewCreator")
  annotationsReviewed     Annotation[]       @relation("AnnotationReviewer")
}

model Annotation {
  // Existing fields...
  reviewerId   String?   @map("reviewer_id") @db.Uuid
  reviewNotes  String?   @map("review_notes") @db.Text
  reviewedAt   DateTime? @map("reviewed_at") @db.Timestamptz(6)

  reviewer     User?     @relation("AnnotationReviewer", fields: [reviewerId], references: [id], onDelete: SetNull)
}
```

---

## 4. Backend Implementation Specification

### 4.1 Admin Review Management Endpoints
Target File: [`Backend/controller/adminController.js`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/adminController.js)

1. **`GET /api/admin/reviews/eligible`**:
   - Queries all completed ranges per annotator.
   - Highlights ranges that are currently unassigned for review vs already assigned for review.
2. **`POST /api/admin/reviews`**:
   - Creates a new `ReviewAssignment`.
   - **Validation Rules:**
     - `startIndex` and `endIndex` must be valid integers where `start <= end`.
     - **Self-Review Guard:** `if (reviewerId === annotatorId)` $\rightarrow$ Return `400: Annotators cannot review their own work.`
     - **Duplicate Index Prevention:** Must verify that no other active `ReviewAssignment` overlaps with `[startIndex, endIndex]`:
       ```javascript
       const existingOverlap = await prisma.reviewAssignment.findFirst({
         where: {
           AND: [
             { startIndex: { lte: end } },
             { endIndex: { gte: start } },
           ]
         },
         include: {
           reviewer: { select: { username: true, firstName: true, lastName: true } }
         }
       });

       if (existingOverlap) {
         return res.status(409).json({
           message: `Indices ${existingOverlap.startIndex}–${existingOverlap.endIndex} are already assigned for review to ${existingOverlap.reviewer.username}. Duplicate review indices are not permitted.`
         });
       }
       ```
3. **`GET /api/admin/reviews`**:
   - Returns all review assignments, with computed progress:
     - `totalToReview`: `endIndex - startIndex + 1`
     - `approvedCount`: Count of annotations in range with `status: APPROVED`
     - `revisionCount`: Count of annotations in range with `status: NEEDS_REVISION`
4. **`DELETE /api/admin/reviews/:id`**:
   - Deletes/unassigns a review assignment if the admin wants to reassign it or cancel it.

### 4.2 Reviewer Workflow Endpoints
Target File: [`Backend/controller/imageController.js`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/imageController.js)

1. **`GET /api/reviews/assigned`**:
   - Checks active `ReviewAssignment` records for `req.user.userId`.
   - Returns images within those ranges, including original OCR `content`, annotator's `correctedContent`, and current `status`.
2. **`POST /api/reviews/decision`**:
   - Reviewer submits decision for an image in their assigned review range:
     - **Approve:** Updates annotation `status = "APPROVED"`, `reviewerId = req.user.userId`, `reviewedAt = new Date()`.
     - **Request Revision:** Updates annotation `status = "NEEDS_REVISION"`, `reviewNotes = req.body.notes`, `reviewerId = req.user.userId`, `reviewedAt = new Date()`.
   - Emits Socket.IO update (`review_saved`) to keep the Admin Dashboard updated in real-time.

---

## 5. Frontend Implementation Specification

### 5.1 Annotator Page: Strict Zero-Disruption Rule
Target File: [`Frontend/src/pages/annotator/Annotator.jsx`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx)
- **No changes to layout, tools, or styles:** The existing canvas, zoom, pan, editor width, Khmer typing support, and infinite scroll are left completely untouched.
- **Accessing Review Tasks:** In the header actions (`annotator-topbar-right`), alongside the existing theme toggle and logout button, add a non-intrusive link:
  ```jsx
  {hasReviewAssignments && (
    <button
      type="button"
      className="annotator-nav-link"
      onClick={() => navigate('/reviewer')}
    >
      Review Mode ({pendingReviewCount})
    </button>
  )}
  ```

### 5.2 Dedicated Reviewer Workspace (`/reviewer`)
Target File: `Frontend/src/pages/reviewer/Reviewer.jsx`
- New dedicated view with a focused verification layout:
  - **Banner:** *"Reviewing work of [Annotator Name] (Images #101 – #250)"*
  - **Left Panel:** High-resolution book image with zoom & pan.
  - **Right Panel (Comparison View):**
    - Original OCR output (read-only baseline).
    - Annotator's transcribed Khmer text.
  - **Review Actions Bar:**
    - `[ Approve & Next ]` (One-click green button)
    - `[ Request Revision ]` (Opens quick feedback input for corrections)
    - `[ Back to My Annotations ]` (Returns to `/annotator`)

### 5.3 Admin Dashboard Review Management
Target File: [`Frontend/src/pages/admin/components/tabs/AssignmentsTab.jsx`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/admin/components/tabs/AssignmentsTab.jsx)
- In the Assignments Tab, add a dedicated section: **"Optional Peer Reviews"**.
- Displays:
  - Active Review Assignments table with progress bars.
  - Eligible Batches list with an **`[ Assign Reviewer ]`** button.
- **Review Assignment Modal:**
  - Select Target Annotator (whose completed work will be reviewed).
  - Select Image Range (validates against target annotator's completed bounds).
  - Select Reviewer (dropdown automatically filters out the target annotator to prevent self-review).
  - Error banner displays if an overlapping review range is attempted.

---

## 6. Implementation Checklist & Phased Roadmap

| Phase | Description | Deliverables |
|:---|:---|:---|
| **Phase 1** | **Database Schema & Migration** | Update [`schema.prisma`](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma) with `ReviewAssignment`, run Prisma migration & generate client. |
| **Phase 2** | **Backend API & Overlap Validation** | Implement review assignment APIs, self-review check, duplicate review index validation, and reviewer decision endpoints. |
| **Phase 3** | **Admin Dashboard Controls** | Build the review assignment modal and review tracking table in the Admin dashboard. |
| **Phase 4** | **Dedicated Reviewer Portal (`/reviewer`)** | Create the `/reviewer` route and comparison UI, leaving `/annotator` design completely untouched. |
| **Phase 5** | **Testing & Socket.IO Realtime** | Verify duplicate index prevention, self-review blocking, review progress updates, and data export. |
