# Peer Review Implementation Plan (Strategy 2)

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**Document:** Implementation Plan — Peer / Cross-Review Workflow  
**Target File:** `docs/plans/Peer-Review-Strategy2-Plan.md`  
**Date:** October 25, 2026  
**Scope:** Annotator Peer-Review (Excludes Admin Overrides / Superuser Authority for now)  

---

## 1. Executive Summary & Objective

In **Strategy 2 (Peer Review / Cross-Review)**, each of the 6 student annotators uses their **single email account** with dual duties:
1. **Primary Annotator:** Transcribes their own assigned image range.
2. **Peer Reviewer:** Inspects and verifies a teammate's submitted image range (without self-review).

This plan breaks down the end-to-end implementation into small, bite-sized, incremental tasks across the Database, Backend APIs, and Frontend Annotator Workspace.

```
[Annotator Workspace]
       │
       ▼ (POST /api/images/submit)
[Status: SUBMITTED]
       │
       ├─► Peer Approves (with or without direct edits) ──► [Status: APPROVED] (Final Ground Truth)
       │
       └─► Peer Rejects with feedback notes ──────────────► [Status: NEEDS_REVISION] 
                                                                  │
                                                                  ▼
                                                      (Bounced back to Annotator)
```

---

## 2. Breakdown of Implementation Tasks

### Phase 1: Database Schema & Modeling (Prisma)

#### Task 1.1: Add Assignment Type to `schema.prisma`
* **File:** `Backend/prisma/schema.prisma`
* **Goal:** Distinguish between an assignment given for primary transcription vs. peer review.
* **Changes:**
  ```prisma
  enum AssignmentType {
    ANNOTATION
    REVIEW
  }

  model Assignment {
    id         String         @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
    startIndex Int            @map("start_index")
    endIndex   Int            @map("end_index")
    type       AssignmentType @default(ANNOTATION) // ANNOTATION or REVIEW
    // relations & indexes ...
    @@index([assigneeId, type])
    @@map("assignments")
  }
  ```

#### Task 1.2: Expand `AnnotationStatus` and Annotation Attribution
* **File:** `Backend/prisma/schema.prisma`
* **Goal:** Track lifecycle states (`SUBMITTED`, `APPROVED`, `NEEDS_REVISION`), reviewer feedback, and both users.
* **Changes:**
  ```prisma
  enum AnnotationStatus {
    PENDING
    IN_PROGRESS
    SUBMITTED       // Annotator submitted for review
    APPROVED        // Reviewer approved (Ready for LLM)
    NEEDS_REVISION  // Reviewer returned with feedback
  }

  model Annotation {
    id               String           @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
    correctedContent String?          @map("corrected_content") @db.Text
    status           AnnotationStatus @default(PENDING)
    reviewNotes      String?          @map("review_notes") @db.Text // Active rejection feedback for annotator

    imageId          Int              @unique @map("image_id")
    annotatorId      String?          @map("annotator_id") @db.Uuid
    reviewerId       String?          @map("reviewer_id") @db.Uuid

    image            Image            @relation(fields: [imageId], references: [id], onDelete: Cascade)
    annotator        User?            @relation("AnnotatorUser", fields: [annotatorId], references: [id], onDelete: SetNull)
    reviewer         User?            @relation("ReviewerUser", fields: [reviewerId], references: [id], onDelete: SetNull)
    history          AnnotationHistory[]

    @@index([annotatorId])
    @@index([reviewerId])
    @@index([status])
    @@map("annotations")
  }

  model AnnotationHistory {
    id           String     @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
    oldText      String?    @map("old_text") @db.Text
    newText      String?    @map("new_text") @db.Text
    action       String?    // "SUBMITTED", "APPROVED", or "REJECTED"
    notes        String?    @db.Text // Permanent archive of rejection notes
    editedAt     DateTime   @default(now()) @map("edited_at") @db.Timestamptz(6)

    annotationId String     @map("annotation_id") @db.Uuid
    annotation   Annotation @relation(fields: [annotationId], references: [id], onDelete: Cascade)

    @@index([annotationId])
    @@map("annotation_history")
  }
  ```

#### Task 1.3: Apply Database Migration
* **Commands:** `npx prisma db push` and `npx prisma generate` in `Backend/`.
* **Verification:** Verify updated columns in database without data loss.

---

### Phase 2: Backend API & Business Logic

#### Task 2.1: Update `GET /api/images/assigned` to Support Modes
* **File:** `Backend/controller/imageController.js`
* **Goal:** Allow fetching images tailored to the active mode (`annotate` vs. `review`).
* **Logic:**
  1. Read `req.query.mode`: `"annotate"` (default) or `"review"`.
  2. If `mode === "annotate"`:
     - Query `Assignment` where `assigneeId = user.id` AND `type = "ANNOTATION"`.
     - Support filter tabs: `"all"`, `"unsaved"` (`PENDING`), `"submitted"` (`SUBMITTED`), `"revision"` (`NEEDS_REVISION`), `"approved"` (`APPROVED`).
  3. If `mode === "review"`:
     - Query `Assignment` where `assigneeId = user.id` AND `type = "REVIEW"`.
     - In review mode, default filter returns images with `status = "SUBMITTED"`.
  4. Include `annotatorName`, `reviewNotes`, and `reviewerName` in serialized JSON items.

#### Task 2.2: Implement `POST /api/images/submit` (Annotator Submission)
* **File:** `Backend/controller/imageController.js`
* **Route:** `Backend/routes/imageRoutes.js`
* **Logic:**
  1. Validate image belongs to an active `ANNOTATION` assignment for `req.user.userId`.
  2. Upsert `Annotation`:
     - `annotatorId = req.user.userId`
     - `correctedContent = req.body.correctedContent`
     - `status = "SUBMITTED"`
     - `reviewNotes = null` (clears previous rejection feedback)
  3. Log to `AnnotationHistory`.
  4. Return HTTP 200 with updated annotation.

#### Task 2.3: Implement `POST /api/images/review-action` (Reviewer Decision)
* **File:** `Backend/controller/imageController.js`
* **Route:** `Backend/routes/imageRoutes.js`
* **Payload:** `{ imageId, action, reviewNotes, correctedContent }`
* **Logic:**
  1. Validate image belongs to an active `REVIEW` assignment for `req.user.userId`.
  2. **Self-Review Guard:** Enforce `annotation.annotatorId !== req.user.userId` (returns HTTP 403 if someone tries to review their own image).
  3. **If `action === "APPROVE"`:**
     - Update `status = "APPROVED"`, `reviewerId = req.user.userId`.
     - If reviewer modified text (`correctedContent`), save reviewer's text and log edit to `AnnotationHistory`.
  4. **If `action === "REJECT"`:**
     - Enforce non-empty `reviewNotes`.
     - Update `Annotation`: `status = "NEEDS_REVISION"`, `reviewerId = req.user.userId`, `reviewNotes`.
     - Create `AnnotationHistory` log: `action = "REJECTED"`, `notes = reviewNotes`, preserving the comment permanently.

---

### Phase 3: Frontend Annotator Workspace (`Annotator.jsx` & CSS)

#### Task 3.1: Workspace Mode Switcher (Header)
* **File:** `Frontend/src/pages/annotator/Annotator.jsx`
* **Goal:** Seamless toggle between personal annotations and peer reviews.
* **UI Component:**
  ```jsx
  <div className="workspace-mode-selector">
    <button 
      className={mode === 'annotate' ? 'active' : ''} 
      onClick={() => switchMode('annotate')}
    >
      ✏️ My Annotations
    </button>
    <button 
      className={mode === 'review' ? 'active' : ''} 
      onClick={() => switchMode('review')}
    >
      🔍 Peer Review {pendingReviewCount > 0 && <span className="badge">{pendingReviewCount}</span>}
    </button>
  </div>
  ```

#### Task 3.2: Annotator Mode Enhancements
* **File:** `Frontend/src/pages/annotator/Annotator.jsx`
* **UI Features:**
  1. **Tab Filters:** Add "Needs Revision" tab with red/amber badge count.
  2. **Feedback Banner:** If active item has `status === 'NEEDS_REVISION'`, display a prominent feedback card above the editor:
     > ⚠️ **Peer Review Feedback:** *"Missed subscript consonant on line 3."*
  3. **Action Buttons:**
     - `[ Save Draft ]` (keeps work in progress).
     - `[ Submit for Review ➔ ]` (sends image to peer's review queue).
  4. **Locking:** When status is `SUBMITTED` or `APPROVED`, disable editing unless bounced back.

#### Task 3.3: Peer Review Mode Workspace
* **File:** `Frontend/src/pages/annotator/Annotator.jsx`
* **UI Features:**
  1. **Peer Context Banner:** *"Reviewing Image #125 submitted by [Peer Name]"*.
  2. **Side-by-Side Reference:** Show original OCR text alongside the peer's corrected text.
  3. **Direct Edit Capability:** Reviewer can edit text directly in the textarea for minor fixes.
  4. **Review Action Buttons:**
     - `[ ✕ Request Revision ]`: Opens modal to type rejection reason (`reviewNotes`).
     - `[ ✓ Approve ]`: Single-click approval (handles both unedited approval and edited approval).

---

### Phase 4: Testing & Verification Checklist

- [ ] **DB Check:** Assignment and Annotation records created with correct `type`, `annotatorId`, and `reviewerId`.
- [ ] **Self-Review Guard:** Server rejects any attempt to review one's own images.
- [ ] **Full Lifecycle Test:**
  1. Annotator A submits image #10.
  2. Reviewer B sees image #10 in their review queue.
  3. Reviewer B rejects image #10 with a note *"Line 2 typo"*.
  4. Annotator A sees image #10 in "Needs Revision", fixes it, and re-submits.
  5. Reviewer B fixes a missed space and clicks `Approve`.
  6. Image #10 reaches `APPROVED` status with full audit history preserved.
