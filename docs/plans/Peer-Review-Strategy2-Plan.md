# Peer Review Implementation Plan: Shared Dynamic Pool Model (Strategy 2 Refined)

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Document:** High-Efficiency Peer Review Workflow Specification (Dynamic Shared Pool Architecture)  
**Target File:** `docs/plans/Peer-Review-Strategy2-Plan.md`  
**Status:** Approved Architecture  
**Goal:** Guarantee ground-truth accuracy for Khmer OCR datasets through peer verification while eliminating review bottlenecks, deadlocks, and administrative overhead.

---

## 1. Executive Summary: Why the Shared Dynamic Pool?

### 1.1 The Flaw of the Rigid 1-to-1 Ring
In an initial ring model ($S_1 \rightarrow S_2 \rightarrow S_3 \rightarrow \dots \rightarrow S_1$), review velocity is strictly bound to individual speed:
* If Student 1 annotates fast, Student 2 is flooded with hundreds of reviews.
* If Student 3 gets sick or delayed by exams, Student 4 is blocked with zero reviews to do.
* Admin must configure 12 separate manual range assignments (6 annotation ranges + 6 review ranges).

### 1.2 The Shared Dynamic Pool Solution
In the **Shared Pool Architecture**, all submitted annotations flow into a unified, team-wide review queue:

```
[Student 1] ──submits──┐
[Student 2] ──submits──┼──► [ SHARED TEAM REVIEW QUEUE ] ◄── Any teammate with free time
[Student 3] ──submits──┘    (Images with status: SUBMITTED)      picks up the next image to review!
                                                                (Rule: annotatorId !== currentUserId)
```

### 1.3 Key Architectural Benefits
1. **Zero Bottlenecks & No Blockers:** Reviewing is decoupled from specific pairings. If one teammate is busy, other active teammates keep the queue moving.
2. **Mathematically Enforced Self-Review Exclusion:** The database query strictly disallows students from seeing or approving their own submissions (`annotatorId != currentUserId`).
3. **Zero Admin Pairing Friction:** Admin only assigns primary annotation ranges (e.g. Images 1–1000 to Student 1, 1001–2000 to Student 2). No review ranges need to be calculated or assigned.
4. **Fair Contribution Tracking:** Every student has two visible metrics on their dashboard:
   * **Annotated:** e.g., $750 / 1000$ images transcribed.
   * **Reviewed:** e.g., $620 / 1000$ reviews contributed to the team pool.

---

## 2. State Machine & Annotation Lifecycle

```
             ┌────────────────────────────────────────────────────────┐
             │                     [ PENDING ]                        │
             │           (Image untouched in batch range)             │
             └───────────────────────────┬────────────────────────────┘
                                         │
                                         ▼ [Annotator clicks Save Draft]
             ┌────────────────────────────────────────────────────────┐
             │                  [ IN_PROGRESS ]                       │
             │             (Annotator working on draft)               │
             └───────────────────────────┬────────────────────────────┘
                                         │
                                         ▼ [Annotator clicks Submit for Review]
             ┌────────────────────────────────────────────────────────┐
             │                   [ SUBMITTED ]                        │
             │     (Locked for Annotator; Enters Shared Review Pool)  │
             └───────────┬────────────────────────────────┬───────────┘
                         │                                │
        [Reviewer clicks Request Revision]       [Reviewer clicks Approve]
        (with mandatory feedback note)           (direct or with minor polish edits)
                         │                                │
                         ▼                                ▼
┌─────────────────────────────────┐      ┌─────────────────────────────────┐
│        [ NEEDS_REVISION ]       │      │          [ APPROVED ]           │
│   (Returned to Annotator;       │      │     (Final Ground Truth;        │
│   feedback banner displayed;    │      │      Locked for both;           │
│   re-submits back to SUBMITTED) │      │      Ready for LLM Export)      │
└─────────────────────────────────┘      └─────────────────────────────────┘
```

### Review Efficiency Rules
* **Fast-Track Minor Edits:** If the reviewer spots a trivial mistake (e.g., 1 missing trailing space or 1 diacritic), the reviewer can edit the text directly in the box and click `Approve`. The system logs `APPROVED_WITH_EDITS`. This avoids a multi-day revision roundtrip for a 2-second fix.
* **Rejections for Substantial Errors:** `NEEDS_REVISION` is reserved for skipped sentences, mistranscriptions, or missing Khmer subscript consonants (*coeng*).

---

## 3. Database Schema Design (Prisma)

### Non-Breaking Schema Updates to `Backend/prisma/schema.prisma`
This preserves existing database records by mapping `annotatorId` to the existing `user_id` column and adding lightweight reviewer attribution and race-condition locking.

```prisma
// 1. Existing AnnotationStatus enum (ensure all states exist)
enum AnnotationStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
  REJECTED
  SUBMITTED
  APPROVED
  NEEDS_REVISION
}

// 2. Updated Annotation Model
model Annotation {
  id               String           @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  correctedContent String?          @map("corrected_content") @db.Text
  status           AnnotationStatus @default(PENDING)
  reviewNotes      String?          @map("review_notes") @db.Text // Feedback message on rejection
  correctedAt      DateTime?        @map("corrected_at") @db.Timestamptz(6)
  updatedAt        DateTime         @updatedAt @map("updated_at") @db.Timestamptz(6)

  // Race-condition guard for shared pool (10-minute temporary lease)
  reviewLockedAt   DateTime?        @map("review_locked_at") @db.Timestamptz(6)
  reviewLockedById String?          @map("review_locked_by_id") @db.Uuid

  imageId     Int     @unique @map("image_id")
  annotatorId String? @map("user_id") @db.Uuid     // Preserves existing database column 'user_id'
  reviewerId  String? @map("reviewer_id") @db.Uuid // Reviewer who approved/rejected

  image          Image               @relation(fields: [imageId], references: [id], onDelete: Cascade)
  annotator      User?               @relation("AnnotatorUser", fields: [annotatorId], references: [id], onDelete: SetNull)
  reviewer       User?               @relation("ReviewerUser", fields: [reviewerId], references: [id], onDelete: SetNull)
  reviewLockedBy User?               @relation("ReviewLockUser", fields: [reviewLockedById], references: [id], onDelete: SetNull)
  history        AnnotationHistory[]

  @@index([annotatorId])
  @@index([reviewerId])
  @@index([status])
  @@index([reviewLockedById, reviewLockedAt])
  @@map("annotations")
}

// 3. Updated AnnotationHistory Model
model AnnotationHistory {
  id           String     @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  oldText      String?    @map("old_text") @db.Text
  newText      String?    @map("new_text") @db.Text
  action       String?    @db.VarChar(50) // "DRAFT_SAVED", "SUBMITTED", "APPROVED", "APPROVED_WITH_EDITS", "REJECTED"
  notes        String?    @db.Text        // Permanent rejection comment or reviewer feedback
  actorId      String?    @map("actor_id") @db.Uuid // Student who performed this action
  editedAt     DateTime   @default(now()) @map("edited_at") @db.Timestamptz(6)

  annotationId String     @map("annotation_id") @db.Uuid
  annotation   Annotation @relation(fields: [annotationId], references: [id], onDelete: Cascade)

  @@index([annotationId])
  @@index([actorId])
  @@map("annotation_history")
}
```

---

## 4. Backend API Specifications

### 4.1 Annotator Submits: `POST /api/images/submit`
* **Route:** Registered in `Backend/routes/imageRoutes.js`
* **Controller:** `Backend/controller/imageController.js`
* **Payload:** `{ imageId: 104, correctedContent: "..." }`
* **Business Logic:**
  1. Validates that `imageId` belongs to an active assignment of `req.user.userId`.
  2. Ensures `correctedContent` is non-empty.
  3. Upserts `Annotation`:
     * `annotatorId = req.user.userId`
     * `correctedContent = trimmedText`
     * `status = "SUBMITTED"`
     * `reviewNotes = null` (clears previous rejection feedback)
     * `correctedAt = new Date()`
  4. Creates `AnnotationHistory` log (`action = "SUBMITTED"`, `actorId = req.user.userId`).
  5. Returns HTTP 200 with serialized item.

---

### 4.2 Fetch Shared Review Queue: `GET /api/images/review-pool`
* **Query Params:** `page = 1`, `limit = 10`, `search = ""`
* **Business Logic:**
  1. Finds all annotations where:
     ```javascript
     where: {
       status: "SUBMITTED",
       annotatorId: { not: req.user.userId } // Anti-self-review guard
     }
     ```
  2. Resolves stable Cloudflare R2 presigned URLs.
  3. Returns serialized image items with:
     * `annotatorName` (First & Last name of the submitter).
     * `submittedAt` (Timestamp of submission).
     * Original OCR `content` and Annotator's `correctedContent`.
  4. Includes header meta: `{ totalInPool, userReviewsCompletedCount }`.

---

### 4.3 Claim Image in Review Pool: `POST /api/images/review-claim`
* **Goal:** Prevents two teammates from reviewing the same image simultaneously.
* **Payload:** `{ imageId: 104 }`
* **Logic:**
  * Checks if `reviewLockedById` is null OR `reviewLockedAt < (now - 10 minutes)`.
  * If free, sets `reviewLockedById = req.user.userId` and `reviewLockedAt = new Date()`.
  * Allows reviewer a 10-minute exclusive lease.

---

### 4.4 Submit Review Decision: `POST /api/images/review-action`
* **Payload:**
  ```json
  {
    "imageId": 104,
    "action": "APPROVE", // "APPROVE" | "REJECT"
    "reviewNotes": "Line 2 missing subscript consonant ្ក", // Required if REJECT
    "correctedContent": "Reviewer's polished text" // Optional if edited inline
  }
  ```
* **Guardrails & Invariants:**
  1. **Strict Self-Review Guard:** If `annotation.annotatorId === req.user.userId`, return HTTP `403 Forbidden`.
  2. **If `APPROVE`:**
     * Check if reviewer edited text (`correctedContent !== annotation.correctedContent`).
     * If edited: update `correctedContent` to reviewer's text, log `action = "APPROVED_WITH_EDITS"`.
     * If unedited: log `action = "APPROVED"`.
     * Update `status = "APPROVED"`, `reviewerId = req.user.userId`, release locks.
  3. **If `REJECT`:**
     * Require `reviewNotes` (min 5 characters).
     * Update `status = "NEEDS_REVISION"`, `reviewerId = req.user.userId`, `reviewNotes`, release locks.
     * Log `action = "REJECTED"` with `notes` in `AnnotationHistory`.

---

### 4.5 Dual Quota & Stats: `GET /api/images/annotator-stats`
Returns personal stats for the logged-in student:
```json
{
  "annotation": {
    "assignedTotal": 1000,
    "inProgress": 120,
    "submitted": 350,
    "needsRevision": 8,
    "approved": 522
  },
  "review": {
    "reviewsCompleted": 480,
    "availableInPool": 45
  }
}
```

---

## 5. Frontend Annotator Workspace Design (`Annotator.jsx`)

### 5.1 Mode Switcher Header
Located in the workspace top bar:

```jsx
<div className="workspace-mode-selector">
  <button 
    className={`mode-btn ${mode === 'annotate' ? 'active' : ''}`}
    onClick={() => setMode('annotate')}
  >
    ✏️ My Annotations
    {needsRevisionCount > 0 && (
      <span className="badge badge-danger" title="Submissions needing your revision">
        {needsRevisionCount}
      </span>
    )}
  </button>
  <button 
    className={`mode-btn ${mode === 'review' ? 'active' : ''}`}
    onClick={() => setMode('review')}
  >
    🔍 Peer Review Pool
    {poolCount > 0 && (
      <span className="badge badge-primary" title="Submissions waiting in team pool">
        {poolCount}
      </span>
    )}
  </button>
</div>
```

---

### 5.2 Annotator Mode Features
1. **Needs Revision Alert Card:** When an image has `status === "NEEDS_REVISION"`, a red alert card mounts above the editor:
   > ⚠️ **Peer Review Feedback (from Sokha):**  
   > *"Line 3 is missing the subscript ្ជ and has an extra space after the period."*
2. **Action Buttons:**
   * `[ 💾 Save Draft ]`: Keeps image in `IN_PROGRESS`.
   * `[ 🚀 Submit for Review (Ctrl+Enter) ]`: Moves to `SUBMITTED`, adds to team review pool.
3. **Read-Only Locking:** If status is `SUBMITTED` or `APPROVED`, the editor is locked with an informative badge.

---

### 5.3 Peer Review Pool Mode Features
1. **Queue Info Banner:**
   * Shows: *"Reviewing Image #104 submitted by **Chan Dara**"*.
2. **Visual Diff Highlighting:**
   * Split view or toggle between:
     * Left: Original OCR output.
     * Right: Annotator's corrected transcription with green/red highlight tags for insertions and deletions.
3. **In-Place Quick Polish:**
   * The reviewer can make instant corrections directly in the right-hand editor.
4. **Action Controls:**
   * `[ ✕ Request Revision (Alt+R) ]`: Opens quick rejection modal with presets (*"Typo"*, *"Missing subscript"*, *"Blurry image"*) + feedback textarea.
   * `[ ✓ Approve & Next (Ctrl+Enter) ]`: Single click approves and automatically loads the next image waiting in the pool.

---

### 5.4 Ergonomic Keyboard Shortcuts

| Shortcut | Annotator Mode | Peer Review Pool Mode |
|---|---|---|
| `Ctrl + S` | Save Draft | Save Polish Edits |
| `Ctrl + Enter` | Submit for Review | Approve & Load Next from Pool |
| `Alt + R` | — | Open Request Revision Modal |
| `Alt + [` / `Alt + ]` | Previous / Next Image | Skip / Next in Pool |
| `Ctrl + D` | Toggle Original OCR Diff | Toggle Visual Diff Highlighting |

---

## 6. Admin Oversight & Dataset Export Integration

### 6.1 Admin Progress Monitoring (`Backend/controller/adminController.js`)
The admin dashboard displays two balanced progress bars per student:
1. **Transcription Progress:** $\frac{\text{Approved} + \text{Submitted}}{\text{Assigned Total}}$
2. **Review Contribution:** $\frac{\text{Reviews Completed}}{\text{Target Quota}}$
3. **Queue Health Indicator:** Alerts admin if `totalInPool > 100` (indicating annotators are outpacing reviewers).

### 6.2 Ground-Truth Dataset Export
In [Dataset-Export-Specification.md](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/Dataset-Export-Specification.md):
* Only annotations with `status: "APPROVED"` are extracted into the final JSONL / Parquet pre-training dataset.
* Images in `SUBMITTED` or `NEEDS_REVISION` remain quarantined until reviewed.

---

## 7. Step-by-Step Implementation Roadmap

### Phase 1: Database Migration
- [ ] Add `reviewNotes`, `reviewerId`, `reviewLockedAt`, `reviewLockedById` to `Annotation` in [schema.prisma](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma).
- [ ] Add `action`, `notes`, `actorId` to `AnnotationHistory`.
- [ ] Run `npx prisma db push` and `npx prisma generate` in `Backend/`.
- [ ] Verify existing records and relations are intact.

### Phase 2: Backend API Endpoints
- [ ] Implement `POST /api/images/submit` in [imageController.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/imageController.js).
- [ ] Implement `GET /api/images/review-pool` (with `annotatorId != req.user.userId`).
- [ ] Implement `POST /api/images/review-claim` (10-minute lease).
- [ ] Implement `POST /api/images/review-action` (APPROVE with optional inline edits, REJECT with mandatory notes, 403 anti-self-review guard).
- [ ] Register new endpoints in [imageRoutes.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/routes/imageRoutes.js).

### Phase 3: Frontend Workspace & Ergonomics
- [ ] Add mode switcher header in [Annotator.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx).
- [ ] Implement "Needs Revision" alert card with reviewer feedback note.
- [ ] Build Review Pool interface with submitter info and visual character diff.
- [ ] Implement inline review editing and one-click "Approve & Next".
- [ ] Bind keyboard shortcuts (`Ctrl+Enter`, `Alt+R`).

### Phase 4: Verification & End-to-End Testing
- [ ] **Self-Review Guard Test:** Attempting to review an image authored by the same user returns HTTP `403`.
- [ ] **Pool Drain Test:** When Student A submits an image, it appears in Student B's review queue.
- [ ] **Revision Loop Test:** Student B rejects image with note $\rightarrow$ Student A fixes and resubmits $\rightarrow$ Student B approves.
- [ ] **Locking Test:** When an image is claimed or approved, it is protected from concurrent edits.
