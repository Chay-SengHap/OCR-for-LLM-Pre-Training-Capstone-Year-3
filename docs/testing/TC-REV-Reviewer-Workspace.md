# Test Suite: Peer Reviewer Workspace (`TC-REV`)

**Target Module:** `Frontend/src/pages/reviewer/Reviewer.jsx` & `Backend/controller/imageController.js`  
**Primary User:** Peer Reviewer (`reviewer1@cadt.edu.kh` or Admin)  
**Workspace Route:** `http://localhost:5173/reviewer`

---

### TC-REV-01: Two-Tab Queue Segregation
- **Precondition:** Reviewer is assigned a review range over an annotator's images.
- **Execution Steps:**
  1. Open browser and sign in as a Reviewer.
  2. Navigate to `/reviewer`.
  3. Inspect sidebar filter tabs.
- **Expected Results:**
  - Sidebar displays exactly **2 tabs**: `To Review (X)` and `Reviewed (Y)`.
  - `To Review` exclusively lists images saved by annotators (`status === "COMPLETED"`).
  - `Reviewed` exclusively lists images approved by reviewers (`status === "APPROVED"`).
  - No `PENDING` (unsaved) images appear in the reviewer queues.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-02: Workload Accounting Formula in Topbar
- **Precondition:** Active review assignment of 10 images (e.g. 2 to review, 2 reviewed, 6 pending by annotator).
- **Execution Steps:**
  1. Observe the stats bar in the topbar header.
- **Expected Results:**
  - Displays: `Total: 10 | To Review: 2 | Reviewed: 2 | Awaiting Annotator: 6`.
  - Formula holds true: $\text{Awaiting Annotator} = \text{Total} - (\text{To Review} + \text{Reviewed})$.
  - Colors are distinct: To Review is blue, Reviewed is green, Awaiting Annotator is muted.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-03: Zero-Latency In-Memory Tab Switching (`tabsCacheRef`)
- **Precondition:** Reviewer has loaded items in `To Review` tab.
- **Execution Steps:**
  1. Click the `Reviewed` tab.
  2. Click back to `To Review` tab.
  3. Inspect the Browser DevTools Network tab.
- **Expected Results:**
  - Tab toggles immediately with $0\text{ ms}$ delay.
  - Zero network requests are dispatched to `/images/reviews/assigned` when returning to an already cached tab.
  - Active selected item and scroll position are preserved.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-04: Approve & Next (`COMPLETED` $\rightarrow$ `APPROVED`)
- **Precondition:** Image is selected in `To Review` tab.
- **Execution Steps:**
  1. Verify the ground-truth text matches the document image.
  2. Press shortcut `Ctrl + Enter` or click green button **Approve & Next** (`អនុម័ត & បន្ទាប់`).
- **Expected Results:**
  - Button shows loading state briefly.
  - Toast notification appears: `Image #X approved as ground truth!`.
  - The approved image is removed from `To Review` and added to `Reviewed` cache.
  - Reviewer automatically advances to the next image in the queue.
  - In topbar, `To Review` counter decrements by 1; `Reviewed` increments by 1.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-05: Request Revision Modal (`COMPLETED` $\rightarrow$ `NEEDS_REVISION`)
- **Precondition:** Image in `To Review` has errors or missing subscript characters.
- **Execution Steps:**
  1. Press shortcut `Alt + R` or click red button **Request Revision** (`ស្នើសុំការកែប្រែ`).
  2. Observe the modal pop-up.
  3. Type specific feedback note: `បន្ទាត់ទី ៣ បាត់ជើង 'ក'`.
  4. Click **Submit Revision Request** (`ផ្ញើសំណើកែប្រែ`).
- **Expected Results:**
  - Toast notification appears: `Image #X marked for revision.`.
  - Modal closes automatically.
  - Image is removed from Reviewer's queue entirely.
  - Image is pushed back to the Annotator's `Unsaved` queue with `NEEDS_REVISION` badge.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-06: High-Res Image Viewer Pan, Zoom & Fit
- **Precondition:** An image is loaded in the central canvas.
- **Execution Steps:**
  1. Click `+` or scroll mouse wheel up to zoom in (test up to 250%).
  2. Click `-` or scroll mouse wheel down to zoom out (test down to 50%).
  3. Click and drag on canvas to pan around image.
  4. Click **Fit** (`សមស្រប`) button or double-click canvas.
- **Expected Results:**
  - Image zooms smoothly around center origin without blurring or pixel distortion.
  - Drag cursor changes to `grabbing` and smoothly translates canvas position.
  - Fit button resets zoom back to 100% and centers image immediately.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-07: Split-Panel Drag Resizer
- **Precondition:** Image viewer and verification text panel are open side-by-side.
- **Execution Steps:**
  1. Hover mouse over the vertical divider line between image canvas and editor panel.
  2. Click and drag left and right.
- **Expected Results:**
  - Cursor changes to `col-resize`.
  - Both panels fluidly resize in real time without layout breaking or text overflowing.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-REV-08: Sidebar Pagination States ($\le 10$ vs $> 10$)
- **Precondition:** Reviewer has tabs with few items and tabs with many items.
- **Execution Steps:**
  1. View a tab with $\le 10$ items (e.g., `Reviewed (2)`).
  2. View a tab with $> 10$ items (e.g., `To Review (25)`).
- **Expected Results:**
  - Tab with $\le 10$ items displays `Loaded 2 of 2` and green badge `✓ All assigned images loaded`.
  - Tab with $> 10$ items displays `Loaded 10 of 25` and button `+ Load Next 10 Images`.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**
