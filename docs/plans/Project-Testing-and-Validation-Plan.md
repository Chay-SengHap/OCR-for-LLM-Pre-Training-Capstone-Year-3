# Project Comprehensive Testing, Validation & Post-Mortem Plan

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**System Architecture:** Node.js Express + Prisma ORM (PostgreSQL) + React 18 (Vite) + Cloudflare R2 Storage + Socket.IO  
**Scope:** Admin Dashboard, Annotator Workspace, Peer Reviewer Workspace, Dataset Export Pipeline

---

## 1. Executive Summary & Retrospective

### 1.1 What Went Right (Key Architectural Successes)
1. **Zero-Migration Decoupled Status Architecture:**
   - In PostgreSQL, the Prisma enum status remains strictly `COMPLETED`. In the user interface, it cleanly surfaces as `SAVED`.
   - **Benefit:** Eliminated database migration risks, avoided breaking existing exported JSONL dataset pipelines, and prevented production schema drift.
2. **In-Memory Tab Caching (`tabsCacheRef`):**
   - Reviewer and Annotator workspaces maintain an active in-memory cache per tab (`to_review`, `reviewed`, `unsaved`, `saved`).
   - **Benefit:** Switching between tabs executes in $0\text{ ms}$ with zero redundant network round-trips and zero Cloudflare R2 egress billings.
3. **Reusable Cumulative Sidebar Pagination (`SidebarPagination.jsx`):**
   - Extracted shared pagination logic across both Annotator and Reviewer workspaces into a unified component.
   - Implemented a 10-per-batch cumulative load model where previous cards remain in view rather than disappearing.
4. **Strict Index-Only Search:**
   - Replaced heavy full-text substring queries on unindexed OCR columns with strict regex parsing (`/^(?:image\s*#?|#)?\s*(\d+)$/i`).
   - Prevents database full table scans on large text corpora while providing immediate exact-match lookups.
5. **Real-Time Bidirectional Event Loop:**
   - Socket.IO updates propagate state changes (`review_decision_saved`, assignments) instantly without requiring manual browser refreshes.
6. **Bilingual Khmer/English Localization:**
   - Both Annotator and Reviewer workspaces dynamically toggle between Khmer and English with responsive typography and zero layout clipping.

---

### 1.2 What Went Wrong & Potential Failure Modes (Risks & Mitigations)

| # | What Went Wrong / Potential Failure Mode | Root Cause | Implemented / Planned Mitigation |
|---|---|---|---|
| **1** | Native browser `title` hover covered entire viewport | Card snippet included full transcription in the HTML `title="..."` attribute, causing browsers to spawn massive tooltips. | Removed native `title` attribute on card snippet divs; kept snippet cleanly clamped with CSS `line-clamp`. |
| **2** | Reviewer count confusion ($2 + 2 \neq 10$) | Reviewer had 10 assigned images, but only 4 were visible (2 to review, 2 reviewed). The remaining 6 were in annotator progress. | Added `Awaiting Annotator: 6` metric to the topbar ($10 - (2 + 2) = 6$), making the workload transparent. |
| **3** | Stale presigned Cloudflare R2 URLs | Cloudflare R2 presigned URLs expire after 4 hours. Long-lived browser sessions saw broken image thumbnails. | Added `handleImageError` fallback that automatically requests a refreshed presigned URL when an image element fails to load. |
| **4** | Rapid infinite scroll flooding backend | Scrolling fast in a 98-image queue could spawn dozens of concurrent fetch requests. | Implemented a 700 ms throttle cooldown and auto-pause threshold after 3 consecutive auto-loads. |
| **5** | Concurrent reviewer and annotator edits | Annotator edits an image while a Reviewer is simultaneously reviewing it. | Reviewer decisions commit atomic database updates. WebSocket event immediately notifies annotators if revision was requested. |
| **6** | Incomplete ground truth in JSONL export | Exporting unverified or rejected transcriptions into the pre-training dataset. | Dataset export pipeline strictly filters `status: "APPROVED"` (and optionally `status: "COMPLETED"` with review bypass flags). |

---

## 2. Complete End-to-End Validation Matrix

```mermaid
flowchart LR
    A[Admin Assigns Range 1-100] --> B[Annotator Workspace]
    B -->|Transcribe & Save| C[Status: COMPLETED / SAVED]
    C --> D[Peer Reviewer Workspace]
    D -->|Decision: APPROVED| E[Status: APPROVED / Ground Truth]
    D -->|Decision: NEEDS_REVISION| F[Status: NEEDS_REVISION]
    F -->|Feedback Banner| B
    E --> G[Admin JSONL Dataset Export]
```

### Test Suite 1: Annotator Workspace Lifecycle

| Test ID | Scenario | Steps to Execute | Expected Result | Status |
|---|---|---|---|---|
| **ANN-01** | Initial Queue Loading | Login as Annotator (`annotator1@cadt.edu.kh`). Open `/annotator`. | 1. `Unsaved` tab shows pending & revision images.<br>2. First 10 items load in sidebar with loaded counter `Loaded 10 of X`. | [ ] Pass / [ ] Fail |
| **ANN-02** | Save Annotation (`PENDING` $\rightarrow$ `COMPLETED`) | Select an unsaved image. Type Khmer text. Press `Ctrl + S` or click **Save Annotation**. | 1. Toast notification "Saved successfully!".<br>2. Item moves from `Unsaved` to `Saved` tab.<br>3. UI status badge displays `SAVED` (`បានរក្សាទុក`). | [ ] Pass / [ ] Fail |
| **ANN-03** | Sidebar Cumulative Pagination | In `Unsaved (98)`, scroll to bottom or click **`+ Load Next 10 Images`**. | 1. Next 10 images append below existing 10 images (total 20 visible).<br>2. Counter updates to `Loaded 20 of 98`.<br>3. Scroll position does not jump to top. | [ ] Pass / [ ] Fail |
| **ANN-04** | Auto-Scroll Pause Limit | Scroll rapidly through 30 items without selecting an image. | 1. Sentinel pauses after 3 consecutive batches.<br>2. Banner displays "Auto-scroll paused. Click below to continue loading." | [ ] Pass / [ ] Fail |
| **ANN-05** | Strict Index Search | 1. Type `#11` or `11`.<br>2. Type `text-query`. | 1. `#11` returns Image #11 only.<br>2. `text-query` returns 0 results without crashing. | [ ] Pass / [ ] Fail |
| **ANN-06** | Out-of-Range Boundary Notice | Type an index outside assigned range (e.g., `#999`). | Shows alert banner: "Image #999 is outside your assigned range". | [ ] Pass / [ ] Fail |
| **ANN-07** | Revision Feedback Display | Open an image flagged as `NEEDS_REVISION`. | Amber banner appears showing reviewer's specific revision feedback notes. | [ ] Pass / [ ] Fail |

---

### Test Suite 2: Reviewer Workspace Lifecycle

| Test ID | Scenario | Steps to Execute | Expected Result | Status |
|---|---|---|---|---|
| **REV-01** | Reviewer Sidebar Queues | Login as Reviewer. Open `/reviewer`. | Sidebar displays exactly 2 tabs: **To Review** (`COMPLETED`) and **Reviewed** (`APPROVED`). | [ ] Pass / [ ] Fail |
| **REV-02** | Workload Accounting Topbar | Observe Topbar stats counter. | Formula holds: $\text{Total} = \text{To Review} + \text{Reviewed} + \text{Awaiting Annotator}$. | [ ] Pass / [ ] Fail |
| **REV-03** | In-Memory Tab Switching | 1. Click **Reviewed**.<br>2. Click **To Review**. | Switching is instantaneous ($0\text{ ms}$ network request). No refetch spinner. | [ ] Pass / [ ] Fail |
| **REV-04** | Approve & Next (`COMPLETED` $\rightarrow$ `APPROVED`) | Select image in **To Review**. Review text. Click **Approve & Next** (`Ctrl + Enter`). | 1. Image removed from **To Review** queue.<br>2. Image added to **Reviewed** tab.<br>3. Reviewer stats update automatically. | [ ] Pass / [ ] Fail |
| **REV-05** | Request Revision (`COMPLETED` $\rightarrow$ `NEEDS_REVISION`) | Click **Request Revision** (`Alt + R`). Enter feedback note. Submit. | 1. Image leaves Reviewer queue.<br>2. Returns to Annotator's `Unsaved` queue with revision notes. | [ ] Pass / [ ] Fail |
| **REV-06** | Image Viewer Controls | Test Zoom In (`+`), Zoom Out (`-`), Drag to Pan, Double-Click Reset, and **Fit** button. | Canvas scales smoothly, pan tracks mouse cursor without glitching, Fit resets zoom to 100%. | [ ] Pass / [ ] Fail |
| **REV-07** | Split-Panel Resizer | Drag the divider between image viewer and text editor. | Left and right panel widths adjust fluidly without text clipping. | [ ] Pass / [ ] Fail |
| **REV-08** | Reviewer Pagination Footer | View tab with $\le 10$ items vs $> 10$ items. | Shows `✓ All assigned images loaded` if total $\le 10$. Shows `+ Load Next 10 Images` if total $> 10$. | [ ] Pass / [ ] Fail |

---

### Test Suite 3: Admin Dashboard & Dataset Pipeline

| Test ID | Scenario | Steps to Execute | Expected Result | Status |
|---|---|---|---|---|
| **ADM-01** | Range Assignment Verification | Navigate to `/admin`. Assign range (e.g., 200–250) to an annotator. | 1. Assigned ranges reflect in database without overlap conflicts.<br>2. Annotator immediately sees new range on login. | [ ] Pass / [ ] Fail |
| **ADM-02** | Progress Analytics | Check Completed vs In-Progress vs Pending charts. | Totals match true database counts (`COMPLETED` + `APPROVED` = Total Done). | [ ] Pass / [ ] Fail |
| **ADM-03** | JSONL Dataset Export | Click **Export JSONL** button. Inspect downloaded file. | 1. File format is valid UTF-8 JSON Lines.<br>2. Each line contains `image_id`, `image_url`, and `ground_truth_text`.<br>3. Contains zero rejected or empty items. | [ ] Pass / [ ] Fail |

---

### Test Suite 4: Localization & Accessibility (Khmer & English)

| Test ID | Scenario | Steps to Execute | Expected Result | Status |
|---|---|---|---|---|
| **I18N-01** | Language Toggle in Reviewer | Click Language Switcher (EN $\leftrightarrow$ KM) in Reviewer topbar. | All titles, buttons, tabs, tooltips, modal headers, and status badges translate immediately. | [ ] Pass / [ ] Fail |
| **I18N-02** | Language Toggle in Annotator | Click Language Switcher (EN $\leftrightarrow$ KM) in Annotator topbar. | All workspace headers, hints, shortcuts, and placeholders translate cleanly. | [ ] Pass / [ ] Fail |
| **I18N-03** | Dark / Light Theme Persistence | Toggle theme switcher in topbar and reload browser. | Selected theme persists in `localStorage` across page reloads without flashing. | [ ] Pass / [ ] Fail |

---

## 3. Automated Verification Checklist

Run the following test scripts from the repository root:

### Step 1: Run Backend API & Database Workflow Test
```powershell
cd d:\CADT\Year3\Capstone Project 1-2\OCR-for-LLM-Pre-Training-Capstone-Year-3\Backend
node scripts/verify_workflow.js
```
*Expected Output:*
- `getMyAssignedImages` returns correct status mappings (`saved`: `COMPLETED`, `APPROVED`; `unsaved`: `PENDING`, `NEEDS_REVISION`).
- `getAssignedReviewImages` filters `COMPLETED` for to-review and `APPROVED` for reviewed.
- Workload calculation verifies `awaitingAnnotator = total - (toReview + reviewed)`.

### Step 2: Validate Frontend Production Build
```powershell
cd d:\CADT\Year3\Capstone Project 1-2\OCR-for-LLM-Pre-Training-Capstone-Year-3\Frontend
npm run build
```
*Expected Output:*
- Build completes with `exit code 0` in $< 1000\text{ ms}$.
- 0 bundle syntax or JSX errors.

---

## 4. Sign-off & Production Readiness Criteria

- [x] Database schema is 100% stable with zero breaking migrations.
- [x] Reviewer sidebar decoupled to 2 tabs with UI badge `SAVED`.
- [x] Browser native tooltip cover-screen bug resolved.
- [x] Reusable `SidebarPagination` component integrated in both workspaces.
- [x] Full Khmer language localization verified for Reviewer and Annotator.
- [ ] Manual verification checklist completed for Annotator, Reviewer, and Admin flows.
- [ ] Exported JSONL verified against Khmer LLM tokenizer and formatting standards.
