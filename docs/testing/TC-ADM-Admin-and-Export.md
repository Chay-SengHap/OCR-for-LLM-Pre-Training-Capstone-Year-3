# Test Suite: Admin Dashboard & Dataset Pipeline (`TC-ADM`)

**Target Module:** `Frontend/src/pages/admin/Dashboard.jsx` & `Backend/controller/adminController.js`  
**Primary User:** System Administrator (`admin@cadt.edu.kh`)  
**Workspace Route:** `http://localhost:5173/admin`

---

### TC-ADM-01: Range Assignment Creation & Boundary Conflict Validation
- **Precondition:** Admin user is signed in on `/admin`.
- **Execution Steps:**
  1. Navigate to **Image Ranges** / **Assignments** tab.
  2. Click **+ Assign Range**.
  3. Select an annotator from dropdown.
  4. Enter `Start Index: 200` and `End Index: 250`.
  5. Click **Confirm Assignment**.
  6. Attempt to assign an overlapping range (e.g. 220–270) to another annotator.
- **Expected Results:**
  - Range 200–250 is created successfully and displays in the assignments table.
  - Attempting an overlapping range is blocked with a validation alert: `"Range overlaps with existing assignment"`.
  - The assigned annotator immediately sees the new range upon next login.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ADM-02: Real-Time Analytics & Aggregate Counting
- **Precondition:** Live database has images in various states (`PENDING`, `COMPLETED`, `APPROVED`, `NEEDS_REVISION`).
- **Execution Steps:**
  1. Open the Admin Overview / Analytics dashboard.
  2. Check **Total Images**, **Completed**, **In Progress**, and **Pending** stat cards.
  3. Check the progress bar per annotator.
- **Expected Results:**
  - Aggregate metrics match actual database counts:
    - $\text{Total Images} = 6,000$.
    - $\text{Completed} = \text{COMPLETED} + \text{APPROVED}$.
  - Progress bar reflects accurate completion percentage without rounding NaN errors.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-ADM-03: Ground-Truth Dataset JSONL Export Pipeline
- **Precondition:** At least 2 images have status `APPROVED`.
- **Execution Steps:**
  1. In Admin Dashboard, click the **Export JSONL** button.
  2. Wait for file download: `khmer_ocr_groundtruth.jsonl`.
  3. Open the downloaded file in a text editor (e.g., VS Code).
  4. Inspect the contents of each line.
- **Expected Results:**
  - Download completes with a valid `.jsonl` file.
  - File is encoded in UTF-8 (Khmer characters display correctly without mojibake/garbled text).
  - Every line is a self-contained valid JSON object:
    ```json
    {"id": 1, "image_url": "...", "ground_truth": "...", "status": "APPROVED"}
    ```
  - Unverified, pending, or rejected images are excluded from the exported ground-truth dataset.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**
