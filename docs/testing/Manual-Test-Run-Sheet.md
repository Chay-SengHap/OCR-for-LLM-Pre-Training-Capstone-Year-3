# Khmer OCR Platform — Manual Test Run Sheet

**Test Execution Date:** ____________________  
**Tester Name:** ____________________  
**Environment:** Localhost Dev (`Backend: 5000` / `Frontend: 5173`)  
**Commit Hash / Branch:** `design-ui`  
**Overall Result:** [ ] PASS  [ ] FAIL

---

## 1. Annotator Workspace Test Suite (`TC-ANN`)

| Test ID | Test Description | Target Result | Status | Notes / Bug ID |
|---|---|---|---|---|
| **ANN-01** | Initial Workspace Loading | Tabs show `Unsaved` & `Saved`, first 10 items load with thumbnails | [ ] Pass  [ ] Fail | |
| **ANN-02** | Save Annotation (`Ctrl + S`) | Status updates to `SAVED` (`បានរក្សាទុក`), item moves to Saved tab | [ ] Pass  [ ] Fail | |
| **ANN-03** | Sidebar Cumulative Pagination | `+ Load Next 10 Images` appends next batch without disappearing cards | [ ] Pass  [ ] Fail | |
| **ANN-04** | Rapid Scroll Auto-Pause | Auto-scroll throttles (700ms) and pauses after 3 batches (30 items) | [ ] Pass  [ ] Fail | |
| **ANN-05** | Strict Index Search | `#11`, `Image 11`, `11` match Image #11; non-numeric queries yield 0 | [ ] Pass  [ ] Fail | |
| **ANN-06** | Out-of-Range Search Alert | `#555` displays boundary notice `"outside your assigned range"` | [ ] Pass  [ ] Fail | |
| **ANN-07** | Revision Feedback Banner | Displays amber reviewer notes banner when status is `NEEDS_REVISION` | [ ] Pass  [ ] Fail | |

---

## 2. Peer Reviewer Workspace Test Suite (`TC-REV`)

| Test ID | Test Description | Target Result | Status | Notes / Bug ID |
|---|---|---|---|---|
| **REV-01** | Two-Tab Queue Segregation | Only 2 tabs: `To Review` (COMPLETED) and `Reviewed` (APPROVED) | [ ] Pass  [ ] Fail | |
| **REV-02** | Workload Accounting Topbar | $\text{Awaiting Annotator} = \text{Total} - (\text{To Review} + \text{Reviewed})$ | [ ] Pass  [ ] Fail | |
| **REV-03** | Zero-Latency Tab Switching | Returning to cached tabs occurs in 0ms with 0 network calls | [ ] Pass  [ ] Fail | |
| **REV-04** | Approve & Next (`Ctrl + Enter`) | Approves image, increments Reviewed count, advances to next image | [ ] Pass  [ ] Fail | |
| **REV-05** | Request Revision Modal (`Alt + R`)| Submits notes, pushes image back to Annotator's `Unsaved` queue | [ ] Pass  [ ] Fail | |
| **REV-06** | Viewer Zoom, Pan & Fit | Smooth scaling up to 250%, draggable canvas, Fit resets to 100% | [ ] Pass  [ ] Fail | |
| **REV-07** | Split-Panel Divider Resizer | Dragging divider adjusts viewer and editor widths smoothly | [ ] Pass  [ ] Fail | |
| **REV-08** | Pagination Footer State | Shows `All loaded` when total $\le 10$, `Load Next 10` when total $> 10$ | [ ] Pass  [ ] Fail | |

---

## 3. Admin Dashboard & Export Test Suite (`TC-ADM`)

| Test ID | Test Description | Target Result | Status | Notes / Bug ID |
|---|---|---|---|---|
| **ADM-01** | Range Assignment Creation | Range assigned without overlap conflicts; shows on annotator login | [ ] Pass  [ ] Fail | |
| **ADM-02** | Real-Time Analytics | Aggregate cards match true DB counts (`COMPLETED` + `APPROVED`) | [ ] Pass  [ ] Fail | |
| **ADM-03** | UTF-8 JSONL Dataset Export | Valid JSONL download containing strictly verified `APPROVED` records | [ ] Pass  [ ] Fail | |

---

## 4. Localization & Theme Test Suite (`TC-I18N`)

| Test ID | Test Description | Target Result | Status | Notes / Bug ID |
|---|---|---|---|---|
| **I18N-01** | Reviewer Khmer Language Toggle | All titles, buttons, tabs, badges, and modals translate to Khmer | [ ] Pass  [ ] Fail | |
| **I18N-02** | Annotator Khmer Language Toggle | Workspace title, hints, shortcuts, and batch badges translate to Khmer | [ ] Pass  [ ] Fail | |
| **I18N-03** | Theme Switching & Persistence | High contrast in both themes; persists in `localStorage` on reload | [ ] Pass  [ ] Fail | |

---

## 5. Security & Access Control Test Suite (`TC-SEC`)

| Test ID | Test Description | Target Result | Status | Notes / Bug ID |
|---|---|---|---|---|
| **SEC-01** | Missing JWT Authentication | Protected routes block unauthenticated access with HTTP `401 Unauthorized` | [ ] Pass  [ ] Fail | |
| **SEC-02** | RBAC Privilege Escalation | Annotators attempting `/admin` or `/api/admin` receive HTTP `403 Forbidden` | [ ] Pass  [ ] Fail | |
| **SEC-03** | Annotator Range IDOR Defense | Overwriting image outside assigned range is blocked with HTTP `403 Forbidden` | [ ] Pass  [ ] Fail | |
| **SEC-04** | Reviewer Range IDOR Defense | Approving image outside assigned review range is blocked with HTTP `403` | [ ] Pass  [ ] Fail | |
| **SEC-05** | Cloudflare R2 Bucket Privacy | Direct unsigned requests or tampered signatures return HTTP `403 AccessDenied` | [ ] Pass  [ ] Fail | |
| **SEC-06** | Presigned URL Expiration | Signatures are strictly bounded to 4-hour lifespan (`expiresIn: 14400`) | [ ] Pass  [ ] Fail | |
| **SEC-07** | SQL Injection Resilience | Payloads blocked by strict index regex; Prisma parameterized queries safe | [ ] Pass  [ ] Fail | |
| **SEC-08** | XSS Sanitization in Editor | `<script>` & `<img onerror>` tags escaped safely as literal text via React JSX | [ ] Pass  [ ] Fail | |
| **SEC-09** | Cryptographic Credential Guard | Passwords stored with bcrypt salt rounds; `passwordHash` omitted from user APIs | [ ] Pass  [ ] Fail | |

---

## Sign-off & Approvals

- **Tester Signature:** _____________________________ **Date:** _________________  
- **Lead Evaluator Signature:** ______________________ **Date:** _________________
