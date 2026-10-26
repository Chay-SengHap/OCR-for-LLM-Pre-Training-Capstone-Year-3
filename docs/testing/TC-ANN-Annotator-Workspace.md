# Test Suite: Annotator Workspace (`TC-ANN`)

**Target Module:** `Frontend/src/pages/annotator/Annotator.jsx` & `Backend/controller/imageController.js`  
**Primary User:** Annotator (`annotator1@cadt.edu.kh`)  
**Workspace Route:** `http://localhost:5173/annotator`

---

### TC-ANN-01: Initial Workspace Queue Loading
- **Precondition:** Annotator account has assigned image ranges (e.g. #1 – #100).
- **Execution Steps:**
  1. Open browser and sign in as `annotator1@cadt.edu.kh`.
  2. Navigate to `/annotator`.
  3. Observe sidebar tabs and items list.
- **Expected Results:**
  - Sidebar shows two filter tabs: `Unsaved (X)` and `Saved (Y)`.
  - First batch of 10 images loads with high-resolution thumbnail images from Cloudflare R2.
  - Sidebar pagination footer displays `Loaded 10 of X` and `10 / batch` (or `10 / កញ្ចប់` in Khmer).
  - Selected first image displays immediately in the central editor canvas and text area.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-02: Save Annotation (`PENDING` $\rightarrow$ `COMPLETED`)
- **Precondition:** An image is open with status `PENDING` in the `Unsaved` tab.
- **Execution Steps:**
  1. Click on the transcription text editor.
  2. Type or modify the Khmer ground-truth text (e.g., `អត្ថបទសាកល្បងត្រឹមត្រូវ`).
  3. Press keyboard shortcut `Ctrl + S` or click the green **Save Annotation** button.
- **Expected Results:**
  - Button state changes briefly to `Saving…`.
  - Green toast notification appears: `Saved successfully!`.
  - The saved item immediately disappears from the `Unsaved` queue and moves to the `Saved` tab.
  - The `Saved (Y)` tab counter increments by +1.
  - The status pill displays `SAVED` (`បានរក្សាទុក`) with class `.saved`.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-03: Sidebar Cumulative Pagination ("Load Next 10")
- **Precondition:** `Unsaved` tab has $> 10$ images.
- **Execution Steps:**
  1. Scroll down the sidebar list to the bottom.
  2. Click the **`+ Load Next 10 Images`** button (or observe IntersectionObserver trigger).
- **Expected Results:**
  - Spinner appears briefly inside button (`Loading more images…`).
  - Next 10 images are appended **below** the existing 10 items (total 20 visible items).
  - Previously loaded items remain intact without collapsing or jumping to top.
  - Counter text updates from `Loaded 10 of X` to `Loaded 20 of X`.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-04: Infinite Scroll Throttling & Auto-Pause Threshold
- **Precondition:** Queue has $> 30$ images.
- **Execution Steps:**
  1. Rapidly scroll down repeatedly through multiple batches without clicking any cards.
- **Expected Results:**
  - Network requests are throttled to a minimum 700ms cooldown (no network spam).
  - After 3 consecutive automated batches (30 items), automated infinite scrolling pauses.
  - A dashed boundary notice appears: `"Auto-scroll paused. Click below to continue loading."`.
  - Clicking the button resumes manual pagination smoothly.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-05: Strict Numeric Index Search
- **Precondition:** Annotator is assigned images #1 to #100.
- **Execution Steps:**
  1. Click the search input box at the top of the sidebar.
  2. Type `#15`.
  3. Clear and type `Image 15`.
  4. Clear and type `15`.
  5. Clear and type `khmer text search query`.
- **Expected Results:**
  - Inputs `#15`, `Image 15`, and `15` all resolve strictly to `Image #15` alone.
  - Input `khmer text search query` matches 0 results and does not trigger unindexed database full-text queries.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-06: Out-of-Range Boundary Notice
- **Precondition:** Annotator is assigned images #1 to #100.
- **Execution Steps:**
  1. In the sidebar search input, type `#555` (outside assigned range).
- **Expected Results:**
  - Sidebar list displays an amber boundary alert card:
    `"Image #555 is outside your assigned range (1-100)"`.
  - Clicking the search clear `(X)` button restores the normal list immediately.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ANN-07: Revision Feedback Notice Banner
- **Precondition:** Peer reviewer has requested revision on an image with feedback notes.
- **Execution Steps:**
  1. Switch to `Unsaved` tab.
  2. Locate an image with status badge `NEEDS REVISION` (`ត្រូវកែប្រែឡើងវិញ`).
  3. Click to open it in the editor.
- **Expected Results:**
  - Above the text editor, a prominent notice banner displays:
    `Revision Feedback: <Reviewer notes here>`.
  - Annotator can edit the text, fix the indicated mistakes, and click **Save Annotation**.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**
