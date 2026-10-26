# Test Suite: Localization & UI Integrity (`TC-I18N`)

**Target Modules:** `Frontend/src/locales/km.json`, `Frontend/src/locales/en.json`, `ThemeToggle.jsx`, `LanguageToggle.jsx`  
**Workspaces:** All (`/annotator`, `/reviewer`, `/admin`, `/login`)

---

### TC-I18N-01: Reviewer Workspace Bilingual Language Toggle
- **Precondition:** User is on `/reviewer`.
- **Execution Steps:**
  1. Click the Language Switcher icon (`EN` / `KM`) in the topbar.
  2. Inspect all text elements across the Reviewer page.
- **Expected Results:**
  - Header changes to `កន្លែងការងារត្រួតពិនិត្យ (Peer Review)`.
  - Topbar stat labels change to `សរុប:`, `រង់ចាំពិនិត្យ:`, `បានពិនិត្យរួច:`, `រង់ចាំអ្នកកត់សម្គាល់:`.
  - Tabs change to `រង់ចាំពិនិត្យ (X)` and `បានពិនិត្យរួច (Y)`.
  - Status pills change to `បានរក្សាទុក` (SAVED) and `បានអនុម័ត` (APPROVED).
  - Action buttons change to `រូបភាពមុន`, `រូបភាពបន្ទាប់`, `ស្នើសុំការកែប្រែ`, `អនុម័ត & បន្ទាប់`.
  - Modal headers and buttons translate to Khmer cleanly.
  - Zero raw translation keys (e.g. `reviewer.undefined`) appear on the screen.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-I18N-02: Annotator Workspace Bilingual Language Toggle
- **Precondition:** User is on `/annotator`.
- **Execution Steps:**
  1. Click the Language Switcher icon (`EN` / `KM`) in the topbar.
  2. Inspect all text elements across the Annotator page.
- **Expected Results:**
  - Workspace title changes to `ខ្មែរ OCR – កន្លែងការងារចំណារពន្យល់`.
  - Filter tabs change to `មិនទាន់រក្សាទុក (X)` and `បានរក្សាទុក (Y)`.
  - Buttons change to `រក្សាទុកចំណារពន្យល់`, `បង្ហាញ OCR ដើម`, `សមស្រប`.
  - Search placeholder changes to `ស្វែងរកតាមលេខរូបភាព (ឧ. #11)...`.
  - Pagination batch badge translates to `10 / កញ្ចប់` and `+ ផ្ទុក 10 រូបភាពបន្ទាប់`.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**

---

### TC-I18N-03: Dark Mode & Light Mode Theme Persistence
- **Precondition:** User is logged into any workspace.
- **Execution Steps:**
  1. Click the Theme Switcher (Sun/Moon icon) in the topbar to switch to Light Mode.
  2. Verify all text, background colors, card borders, and buttons have high contrast.
  3. Reload the browser page (`F5`).
  4. Toggle back to Dark Mode and reload browser.
- **Expected Results:**
  - In both light and dark themes, text contrast ratio passes WCAG readability standards.
  - No white text on white backgrounds or black text on dark backgrounds.
  - Selected theme preference persists in `localStorage` across page reloads without flashing.
- **Pass/Fail:** [ ] Pass  [ ] Fail  
- **Tester Notes:**
