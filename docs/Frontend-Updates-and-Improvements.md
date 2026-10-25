# Complete Frontend & Admin Updates Documentation

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Date:** October 25, 2026  
**Author:** Pair-Programming Master Summary  

---

## Table of Contents
1. [Overview of Work Done](#1-overview-of-work-done)
2. [Session & Cookie Synchronization Across Tabs](#2-session--cookie-synchronization-across-tabs)
3. [Login Page Redesign (OCR Ground-Truth Motif)](#3-login-page-redesign-ocr-ground-truth-motif)
4. [Admin Dashboard Lazy Loading & Shimmer Skeletons](#4-admin-dashboard-lazy-loading--shimmer-skeletons)
5. [Annotator Account Management & Password Reset](#5-annotator-account-management--password-reset)
6. [Image Range Allocation & Strict Overlap Prevention](#6-image-range-allocation--strict-overlap-prevention)
7. [Image Ranges Tab Redesign (SKILL-2 Principles)](#7-image-ranges-tab-redesign-skill-2-principles)
8. [Annotator Workspace Topbar Redesign](#8-annotator-workspace-topbar-redesign)
9. [Complete Registry of Modified Files](#9-complete-registry-of-modified-files)

---

## 1. Overview of Work Done

During this session, we addressed comprehensive frontend design, architectural improvements, and security enhancements across both the **Admin Dashboard** and the **Annotator Workspace**:

1. **Authentication Session Analysis:** Explained why opening Admin and Annotator in adjacent tabs synchronizes roles, and outlined testing solutions using browser isolation.
2. **Login Page Visual Identity:** Redesigned following [SKILL (2).md](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/.agents/skills/my-custom-skill/SKILL%20%282%29.md) with trimmed copy, Khmer character matrices, and project color tokens.
3. **Lazy Loading Skeletons:** Implemented shimmer placeholders for all dashboard widgets, stat cards, comparison charts, and tables while data fetches.
4. **Annotator Status & Password Reset:** Fixed activate/deactivate button logic and enabled administrators to reset annotator passwords directly from the Edit Annotator modal.
5. **Image Range Editing & Overlap Enforcement:** Changed the assignment button to "Edit Image Index Range" (pre-populating existing boundaries) and strictly prevented assigning index ranges that overlap with other annotators.
6. **Unboxed Range Tags & Unique Segments:** Removed heavy colored background boxes behind image ranges (`#1 — #10`, `None`) and partition types (`Unique segment`), rendering clean inline typography and crisp SVG icons.
7. **Image Ranges Status Bar Redesign:** Replaced marketing badges and boilerplate text with an editorial **Corpus Partition Bar** showing index space (`#1 — #N`), allocation progress (`X / Y (Z%)`), unassigned count, active segments, and an action button.
8. **Annotator Topbar Layout Alignment:** Centered the assignment metrics (`Assigned`, `Unsaved`, `Completed`) in the topbar, relocated `<ThemeToggle />` and `<LanguageToggle />` to the top-right next to `Sign Out`, and adjusted the language toggle `border-radius: 6px` to match `Sign Out`.

---

## 2. Session & Cookie Synchronization Across Tabs

### The Problem
When testing with two tabs in the same browser (one logged in as **Admin** and the other as **Annotator**), refreshing both tabs caused both to switch to the exact same role.

### The Technical Reason
Web browsers maintain a **single unified cookie store** per domain/origin (`localhost:5173` / `localhost:5000`).

```
+-------------------------------------------------------------+
|                     Browser Cookie Jar                      |
|                  (Shared by all regular tabs)               |
|                                                             |
|   Step 1: Tab 1 logs in as ADMIN     --> token = "admin_jwt"|
|   Step 2: Tab 2 logs in as ANNOTATOR --> token = "ann_jwt"  |
|                                          (Overwrites token!)|
+-------------------------------------------------------------+
               |                               |
       Tab 1 (Admin)                   Tab 2 (Annotator)
   Press Refresh: Sends              Press Refresh: Sends
   Cookie: token="ann_jwt"           Cookie: token="ann_jwt"
               |                               |
               v                               v
        Both tabs are now authenticated as ANNOTATOR!
```

### The Solution for Concurrent Testing
- **Option 1 (Recommended):** Use an **Incognito / Private Window** for the second account. Incognito maintains a completely isolated cookie jar.
- **Option 2:** Open a separate browser (e.g., Chrome for Admin, Firefox or Edge for Annotator).
- **Option 3:** Use distinct browser profiles or Firefox Multi-Account Containers.

---

## 3. Login Page Redesign (OCR Ground-Truth Motif)

We stripped away generic SaaS boilerplate, unnecessary SVGs, and bloated descriptions to ground the login page directly in the Khmer OCR dataset project.

```
BEFORE (Generic & Wordy):
+---------------------------------------------------------------+
| [*] CADT • CAPSTONE 2026                       [*] Sign In    |
|                                                               |
| Khmer OCR Dataset Platform                     Email:         |
| Building Ground-Truth Datasets for Khmer...    [            ] |
| (Long paragraph explaining literature...)      Password:      |
|                                                [            ] |
| Group 12 • Faculty of Digital Engineering      [Sign In to W] |
+---------------------------------------------------------------+

AFTER (Clean, Restrained, Subject-Grounded):
+---------------------------------------------------------------+
| [•] Khmer OCR Platform                         Sign In        |
|                                                Access your... |
|  +-----------------------------------------+                  |
|  | [OCR Ground Truth]                      |   Email          |
|  |                                         |   [            ] |
|  |     ក  ខ  គ  ឃ  ង  ច  ឆ  ជ  ឈ  ញ        |                  |
|  +-----------------------------------------+   Password       |
|                                                [          👁 ] |
|  Khmer OCR for LLM Pre-Training                               |
|  Curating high-precision transcription tokens  [  Sign In   ] |
|                                                               |
|  Capstone Project G12                                         |
+---------------------------------------------------------------+
```

### Key Changes:
- **Concise Copy:** Shortened English (`en.json`) and Khmer (`km.json`) copy.
- **Consonant Matrix Motif:** Scanner boundary frame with real Khmer consonants (`ក ខ គ ឃ ង ច ឆ ជ ឈ ញ`).
- **Color Token Uniformity:** Powered by `--brand`, `--page`, `--card`, `--line`, and `--ink`.

---

## 4. Admin Dashboard Lazy Loading & Shimmer Skeletons

To avoid flashing empty/zero values or blank layouts while database endpoints (`/api/admin/overview`, `/api/admin/annotators`, `/api/admin/assignments`) respond, we introduced `<Skeleton />` loaders.

```
                    Data Fetching: loading = true
                                 │
     ┌───────────────────────────┼───────────────────────────┐
     ▼                           ▼                           ▼
[Overview Banner]         [4 Metric Cards]           [Data Tables]
┌──────────────────┐     ┌─────┐ ┌─────┐ ┌─────┐     ┌──────────────────┐
| ▓▓▓▓▓▓▓▓▓▓▓▓▓▓   |     |▓▓▓▓▓| |▓▓▓▓▓| |▓▓▓▓▓|     | ⬤ ▓▓▓▓▓  ▓▓▓ ▓▓▓ |
| ▓▓▓▓▓▓▓▓  [▓▓▓%] |     |▓▓▓▓▓| |▓▓▓▓▓| |▓▓▓▓▓|     | ⬤ ▓▓▓▓▓  ▓▓▓ ▓▓▓ |
| ░░░░░░░░░░░░░░░░ |     └─────┘ └─────┘ └─────┘     └──────────────────┘
└──────────────────┘
 (Shimmer Track)          (Shimmer Numbers)           (Shimmer User Rows)
                                 │
                    Data Received: loading = false
                                 ▼
                    Display actual database values!
```

### Components Enhanced:
1. **`<Skeleton />` Shimmer Component:** Custom component with CSS keyframes `@keyframes nd-shimmer`.
2. **Overview Progress Banner:** Displays placeholder bars and animated progress track.
3. **Stat Cards (4x):** Shows placeholders for Total Dataset, Completed, Pending Work, and Active Team.
4. **Comparison Chart:** Multi-bar skeleton visual during payload aggregation.
5. **Tables:** Overview, Annotators, and Assignments render realistic avatar, text, and badge skeletons.

---

## 5. Annotator Account Management & Password Reset

### 1. Active / Inactive Status Icon Fix
- **Active Account (`isActive: true`):** Displays a green `<UserCheck className="nd-icon-activate" />`. Clicking deactivates the account.
- **Deactivated Account (`isActive: false`):** Displays an amber `<UserX className="nd-icon-deactivate" />`. Clicking activates the account.

### 2. Password Reset in Edit Modal
- Added an optional **"Reset Password (Optional)"** input field in the Edit Annotator modal.
- If left blank, the annotator's existing password is preserved.
- If provided, the password is encrypted using `bcrypt.hash(password, 10)` in `Backend/controller/adminController.js` via `PATCH /api/admin/annotators/:id`.

---

## 6. Image Range Allocation & Strict Overlap Prevention

To maintain strict ground-truth dataset integrity, overlapping image index ranges across annotators are strictly prohibited.

```
       Annotator A: Indices 1 to 10
       ┌──────────────────────────┐
       │ #1                    #10│
       └──────────────────────────┘
                  Overlap Conflict Blocked!
                  ❌ Cannot assign Indices 5 to 15 to Annotator B
                                   ┌──────────────────────────┐
                                   │ #11                   #20│
                                   └──────────────────────────┘
                                   Annotator B: Indices 11 to 20 (Allowed)
```

### Implementation Details:
1. **Action Button Behavior:**
   - Changed row action from generic `Assign New Range` to **"Edit Image Index Range"**.
   - If the annotator has an existing assignment (e.g. `11-20`), the modal opens with `startIndex = 11` and `endIndex = 20` pre-filled.
   - If the annotator has no assignment (`None`), it prompts for a new range.
2. **Overlap Validation (Frontend):**
   - Real-time client-side collision check against existing assignments (excluding the active assignment when editing).
   - The "Confirm Allocation" button is disabled with an error banner detailing conflicting assignments.
3. **Backend Enforcement (`adminController.js`):**
   - Added `updateAssignment` (`PATCH /api/admin/assignments/:id`).
   - Server-side query checks for index intersection:
     ```javascript
     const conflict = await prisma.assignment.findFirst({
       where: {
         id: { not: assignmentId },
         startIndex: { lte: end },
         endIndex: { gte: start },
       },
     });
     if (conflict) {
       return res.status(409).json({ error: "Conflict: Requested range overlaps with another annotator." });
     }
     ```

---

## 7. Image Ranges Tab Redesign (SKILL-2 Principles)

### Before vs After

```
BEFORE:
[ 100 Image Sequential Dataset ]  (Loud green badge)
Manual Image Range Allocation
Assign discrete index windows (1 to 100) to individual annotators. Overlapping ranges are supported...
                                                         [ + Assign New Range ]  (Oversized lime button)
Table Row:
| [#1 — #10] (Boxed) | 10 images | SC Srong Chhay | [✓ Unique Segment] (Dark green box) | ... |

AFTER:
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ Index boundaries   Corpus allocated     Allocation meter         Active partitions     │
│ #1 — #100          60 / 100 (60%)       [═══════        ]        6 segments            │
│                                         40 images unassigned                           │
│                                                            [ + Assign range ]          │
└────────────────────────────────────────────────────────────────────────────────────────┘
Table Row:
| #1 — #10 (Clean text) | 10 images | SC Srong Chhay | ✓ Unique segment (No box) | ... |
```

### Design Improvements:
1. **Clean Status Strip (`.nd-range-overview-bar`):**
   - Replaced loud pill badges with clean tabular figures.
   - Displays real metrics: Total dataset index space, allocated count/percentage, sleek 4px progress line, unassigned count, and active segments.
2. **Unboxed Range Numbers (`.nd-range-pill`):**
   - Removed `background`, `border`, and `padding`.
   - Styled with clean tabular numerals (`font-weight: 600; font-size: 13px; font-variant-numeric: tabular-nums;`).
3. **Unboxed "Unique Segment" (`.nd-tag-unique`):**
   - Removed background pill and borders.
   - Clean inline text in sentence case (`Unique segment`) paired with a minimal `<Check size={13} strokeWidth={2.4} />` icon.

---

## 8. Annotator Workspace Topbar Redesign

In `Frontend/src/pages/annotator/Annotator.jsx` and `Annotator.css`, the workspace header was updated for balance and symmetry:

```
BEFORE:
+---------------------------------------------------------------------------------------+
| * Khmer OCR – Annotation Workspace             Assigned: 10 | Unsaved: 0 | Done: 10  [Out] |
+---------------------------------------------------------------------------------------+
|                                  [Editor Footer: Save Annotation   Ctrl+S    (EN) (☼)]|
+---------------------------------------------------------------------------------------+

AFTER:
+---------------------------------------------------------------------------------------+
| * Khmer OCR – Annotation Workspace    Assigned: 10 | Unsaved: 0 | Done: 10    (☼) [EN] [Out] |
| (Left aligned)                                 (Centered)                 (Right aligned)     |
+---------------------------------------------------------------------------------------+
|                                  [Editor Footer: Save Annotation   Ctrl+S]             |
+---------------------------------------------------------------------------------------+
```

### Key Changes:
1. **Centered Metrics:** `Assigned`, `Unsaved`, and `Completed` moved into `.annotator-topbar-center`.
2. **Top-Right Controls:** `<ThemeToggle />` and `<LanguageToggle />` relocated next to `Sign Out`.
3. **Clean Footer:** Removed toggles from the text transcription footer, leaving it focused on saving.
4. **Button Symmetry:** In [LanguageToggle.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/components/LanguageToggle.css), changed `border-radius: 9999px` to `border-radius: 6px` and `height: 30px` to match the **Sign Out** button.

---

## 9. Complete Registry of Modified Files

| File | Type | Description |
| :--- | :--- | :--- |
| [Frontend/src/pages/annotator/Annotator.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx) | React | Centered topbar metrics, moved theme & language toggles to top-right, cleaned bottom footer. |
| [Frontend/src/pages/annotator/Annotator.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.css) | CSS | Added `.annotator-topbar-center`, `flex: 1` alignment, and `.stat-divider`. |
| [Frontend/src/components/LanguageToggle.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/components/LanguageToggle.css) | CSS | Set `border-radius: 6px` and `height: 30px` to match Sign Out button. |
| [Frontend/src/pages/admin/Dashboard.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/admin/Dashboard.jsx) | React | Added lazy loading `<Skeleton />`, status toggle fix, password reset field, non-overlapping range allocation, redesigned image range status bar, and unboxed pills/tags. |
| [Frontend/src/pages/admin/components/tabs/AssignmentsTab.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/admin/components/tabs/AssignmentsTab.jsx) | React | Mirrored redesigned range status bar, unboxed index window, and clean `Unique segment`. |
| [Frontend/src/pages/admin/dashboard.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/admin/dashboard.css) | CSS | Removed background box/borders from `.db-range-tag`, `.db-tag-unique`, and `.db-tag-overlap`. |
| [Frontend/src/pages/login/Login.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/login/Login.jsx) | React | Redesigned layout with Khmer ground-truth consonant matrix. |
| [Frontend/src/pages/login/Login.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/login/Login.css) | CSS | Trimmed styles and applied theme tokens. |
| [Frontend/src/locales/en.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/en.json) | JSON | Concise English localization. |
| [Frontend/src/locales/km.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/km.json) | JSON | Concise Khmer localization. |
| [Backend/controller/adminController.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/adminController.js) | Node.js | Password reset hashing and strict overlap rejection on assignments. |
| [Backend/routes/adminRoutes.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/routes/adminRoutes.js) | Node.js | Added route `PATCH /assignments/:id`. |
| [Frontend/src/locales/en.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/en.json) | JSON | Complete Annotator workspace localization strings and search placeholders/notices. |
| [Frontend/src/locales/km.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/km.json) | JSON | Natural, domain-accurate Khmer translations for the Annotator workspace. |
| [Backend/prisma/schema.prisma](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma) | Prisma | Added missing `SUBMITTED`, `APPROVED`, and `NEEDS_REVISION` enum values to match PostgreSQL `AnnotationStatus`. |

---

## 10. Complete Annotator Workspace Translation

In `Frontend/src/pages/annotator/Annotator.jsx`, full `react-i18next` localization was connected:
1. **Header & Topbar Controls:** Localized workspace title, status tooltips, and action buttons.
2. **Sidebar Controls & Navigation:** Dynamic translation of search placeholder, filter tabs (`Unsaved (X)`, `Saved (X)`), result counts, batch size indicators, and infinite-scroll pagination badges.
3. **Empty & Completed States:** Localized messages for empty tabs, praise messages when all items are saved, and loading skeletons.
4. **Card Metadata:** Localized `Image #X`, `Book: Y`, and status tags (`Corrected` / `Unsaved`).
5. **Canvas & Viewer Controls:** Localized center viewer header, status tags, prev/next buttons, canvas hint badges, and fit button.
6. **Editor & Diff Controls:** Localized ground-truth editor header, toggle OCR button, font sizing tooltips, reference box, reset button, save button, shortcut hint, and toasts.

---

## 11. Image Search by Assigned Index & Partition Boundary Validation

### The Problem Solved
Previously, annotators searching by visual ID (e.g. typing `#11` or `# 11`) failed because `parseInt("#11", 10)` returned `NaN`, falling back to full-text substring search which pulled in irrelevant images whose content contained "11". Furthermore, if an index outside their partition was searched, no feedback was provided.

### The Solution:
1. **Smart Backend Index Parsing (`Backend/controller/imageController.js`):**
   - Uses regex `/^(?:image\s*#?|#)?\s*(\d+)$/i` to sanitize strings like `#11`, `# 11`, and `image 11`.
   - Directly executes exact `{ id: exactIndex }` match, avoiding content substring pollution.
   - Preserves general substring search across `path`, `bookId`, and `content` for non-numeric queries.
2. **Client-Side Quick Jump & Auto-Scroll (`Frontend/src/pages/annotator/Annotator.jsx`):**
   - If the searched index is already loaded in current items, it activates instantly (0ms latency).
   - Sidebar item cards now have unique `id="item-{id}"` and smoothly scroll into view upon selection.
3. **Partition Boundary Warning Banner:**
   - Detects if an annotator searches an index outside their assigned ranges (e.g. searching `#99` when assigned `11–20`).
   - Displays an inline warning notice: *"Image #99 is outside your assigned range (#11 — #20)."*
4. **Search Clear Button `(X)`:**
   - Added a clear button to the search input with instant cache restoration when cleared.
   - Styled in `Frontend/src/pages/annotator/Annotator.css`.
