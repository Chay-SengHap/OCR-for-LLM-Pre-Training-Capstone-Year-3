# Frontend Updates & Improvements Documentation

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Date:** October 25, 2026  
**Author:** Pair-Programming Summary  

---

## Table of Contents
1. [Overview of Work Done](#1-overview-of-work-done)
2. [Why Admin & Annotator Tabs Synced (Cookie Behavior)](#2-why-admin--annotator-tabs-synced-cookie-behavior)
3. [Login Page Redesign](#3-login-page-redesign)
4. [Admin Dashboard Lazy Loading & Skeleton Placeholders](#4-admin-dashboard-lazy-loading--skeleton-placeholders)
5. [Summary of Files Modified](#5-summary-of-files-modified)

---

## 1. Overview of Work Done

During this session, we addressed three major areas:
1. **Investigated Session Synchronization Across Tabs:** Explained why opening Admin in one tab and Annotator in another tab inside the same browser session synchronizes the role on refresh.
2. **Redesigned the Login Page:** Streamlined copy, followed our project color palette, and replaced generic decorative graphics with an OCR-specific ground-truth visual motif.
3. **Implemented Lazy Loading Skeletons in Admin Dashboard:** Replaced blank/zero states with animated shimmer skeleton loaders so the dashboard looks smooth and responsive while live data is being fetched.

---

## 2. Why Admin & Annotator Tabs Synced (Cookie Behavior)

### The Problem
When you opened two tabs in the same browser window—one logged in as Admin and the other as Annotator—refreshing the pages caused both tabs to switch to the exact same role.

### The Technical Reason
Web browsers share a **single cookie jar** across all regular tabs and windows for the same domain and port (`localhost:5173` / `localhost:5000`).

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

### The Solution for Testing Both Roles Simultaneously
To test Admin and Annotator at the same time without them overriding each other:
- **Option 1 (Recommended):** Use an **Incognito / Private Window** for the second account. Incognito mode has a separate, isolated cookie jar.
- **Option 2:** Open a **different browser** (e.g. Chrome for Admin and Firefox for Annotator).
- **Option 3:** Use **Firefox Multi-Account Containers** or Chrome Profiles.

---

## 3. Login Page Redesign

We applied the design guidelines from the frontend skill to make the login page clean, intentional, and grounded in the Khmer OCR subject matter.

### Visual Comparison

```
BEFORE (Wordy, Generic Defaults):
+---------------------------------------------------------------+
| [*] CADT • CAPSTONE 2026                       [*] Sign In    |
|                                                               |
| Khmer OCR Dataset Platform                     Email:         |
| Building Ground-Truth Datasets for Khmer...    [            ] |
| (Long paragraph explaining literature...)      Password:      |
|                                                [            ] |
| Group 12 • Faculty of Digital Engineering      [Sign In to W] |
+---------------------------------------------------------------+

AFTER (Clean, Trimmed, OCR Ground-Truth Visual Motif):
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

### Key Improvements
1. **Trimmed Copy:**
   - English (`en.json`): Changed wordy descriptions to concise statements: `"Khmer OCR for LLM Pre-Training"`, `"Sign In"`.
   - Khmer (`km.json`): Streamlined phrases to sound natural and direct without unnecessary filler text.
2. **Subject-Matter OCR Visual Motif:**
   - Created a scanner-like boundary box representing ground-truth text annotation with Khmer character samples (`ក ខ គ ឃ ង...`).
   - Removed generic decorative asterisks and heavy colorful gradient overlays.
3. **Color Consistency:**
   - Strict use of theme variables: `--brand` (`#84CC16` in light mode, `#BEF264` in dark mode), `--page`, `--card`, `--line`, and `--ink`.
   - Works cleanly in both Light and Dark themes.

---

## 4. Admin Dashboard Lazy Loading & Skeleton Placeholders

### Why Skeleton Loading?
When the Admin dashboard fetches live data from the database (`/api/admin/overview`, `/api/admin/annotators`, `/api/admin/assignments`), network latency can cause delays. Showing blank spaces or `0` counts can look broken. 

Instead, we implemented **shimmer skeleton loaders** that mimic the layout of real cards, charts, and tables while data loads.

### Visual Architecture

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

### Components Updated with Skeletons
1. **`<Skeleton />` Shimmer Primitive:**
   - Uses an animated CSS gradient (`@keyframes nd-shimmer`) that flows smoothly across the surface.
   - Adapts to light and dark modes using `--border-subtle` and `--bg-card-subtle`.
2. **Progress Banner:**
   - Shimmer placeholder for percentage and remaining counts.
   - Animated progress track while dataset count calculates.
3. **Stat Cards:**
   - Total Dataset, Completed, Pending Work, and Active Team cards show placeholder bars instead of flashing `0`.
4. **Annotator Comparison Chart:**
   - Displays a structured multi-bar placeholder while chart series are being compiled.
5. **Tables (Overview, Annotators, Assignments):**
   - Shows rows with circular avatar skeletons, text line placeholders, and pill badge placeholders.
6. **Sidebar Quick Status Widget:**
   - Shimmers smoothly until backend metrics resolve.

---

## 5. Summary of Files Modified

| File | Changes Made |
| :--- | :--- |
| [Frontend/src/pages/login/Login.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/login/Login.jsx) | Simplified layout, added OCR character frame motif, trimmed text. |
| [Frontend/src/pages/login/Login.css](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/login/Login.css) | Cleaned CSS rules, removed asterisks, matched theme color tokens. |
| [Frontend/src/locales/en.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/en.json) | Shortened and refined English translation keys. |
| [Frontend/src/locales/km.json](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/locales/km.json) | Shortened and refined Khmer translation keys. |
| [Frontend/src/pages/admin/Dashboard.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/admin/Dashboard.jsx) | Created `<Skeleton />`, added lazy loading, fixed active/deactivated icon states, added password reset field in Edit modal, changed range button to Edit Index Range, and strictly blocked assigning indices already allocated to another annotator. |
| [Backend/controller/adminController.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/adminController.js) | Supported updating passwords in `PATCH /api/admin/annotators/:id`, added `PATCH /api/admin/assignments/:id` for updating index ranges, and strictly rejected assigning overlapping index ranges across annotators. |
| [Backend/routes/adminRoutes.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/routes/adminRoutes.js) | Added route `PATCH /assignments/:id` for editing assignment boundaries. |
