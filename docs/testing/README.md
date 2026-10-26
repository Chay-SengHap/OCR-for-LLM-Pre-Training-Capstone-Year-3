# Khmer OCR Platform — Manual Test Execution Guide

This directory contains the standardized manual test suites for verifying all user roles, state lifecycles, and data pipelines in the Khmer OCR Ground-Truth Annotation Platform (Capstone Year 3).

---

## Test Environment Prerequisites

1. **Backend Server:** Running on `http://localhost:3000` (`npm start` in `/Backend`)
2. **Frontend Client:** Running on `http://localhost:5173` (`npm run dev` in `/Frontend`)
3. **Database:** PostgreSQL (Supabase) connected and migrated
4. **Cloud Storage:** Cloudflare R2 bucket accessible with presigned URLs active
5. **Supported Browsers:** Google Chrome (recommended), Edge, Firefox

---

## Test Accounts & Roles

| Role | Username / Email | Default Password | Workspace Route |
|---|---|---|---|
| **System Admin** | `admin@cadt.edu.kh` | `Admin@123` | `/admin` |
| **Annotator** | `annotator1@cadt.edu.kh` | `Annotator@123` | `/annotator` |
| **Peer Reviewer** | `reviewer1@cadt.edu.kh` | `Reviewer@123` | `/reviewer` |

---

## Test Suites Overview

| Document | Suite Code | Description | Total Test Cases |
|---|---|---|---|
| [TC-ANN-Annotator-Workspace.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/TC-ANN-Annotator-Workspace.md) | `ANN-01` – `ANN-07` | Workspace loading, text editing, saving, cumulative pagination, index search, and revision banners | 7 |
| [TC-REV-Reviewer-Workspace.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/TC-REV-Reviewer-Workspace.md) | `REV-01` – `REV-08` | 2-tab reviewer sidebar, workload formula, 0ms tab switching, approvals, revision modal, and viewer canvas | 8 |
| [TC-ADM-Admin-and-Export.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/TC-ADM-Admin-and-Export.md) | `ADM-01` – `ADM-03` | Range assignments, progress metrics, and ground-truth JSONL export | 3 |
| [TC-I18N-Localization-and-UI.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/TC-I18N-Localization-and-UI.md) | `I18N-01` – `I18N-03` | Bilingual Khmer/English toggle, status badge localization, and dark/light mode persistence | 3 |
| [TC-SEC-Security-and-Access-Control.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/TC-SEC-Security-and-Access-Control.md) | `SEC-01` – `SEC-09` | JWT token enforcement, RBAC escalation guards, IDOR range isolation, R2 privacy, SQLi, XSS, and bcrypt hashing | 9 |
| [Manual-Test-Run-Sheet.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/Manual-Test-Run-Sheet.md) | All | Consolidated printable execution checklist for testers and evaluators | 30 |

---

## Execution Protocol

1. Execute test cases sequentially from `ANN-01` through `SEC-09`.
2. Mark test status as `PASS`, `FAIL`, or `BLOCKED` in [Manual-Test-Run-Sheet.md](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/testing/Manual-Test-Run-Sheet.md).
3. If a test fails, document the browser console errors and backend server logs.
