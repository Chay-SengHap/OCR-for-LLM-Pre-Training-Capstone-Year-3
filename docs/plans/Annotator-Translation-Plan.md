# Implementation Plan: Full Translation & Localization for Annotator Workspace

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Target Component:** `Frontend/src/pages/annotator/Annotator.jsx`  
**Localization Files:** `Frontend/src/locales/en.json` & `Frontend/src/locales/km.json`  
**Status:** Plan Phase (Draft)  
**Date:** October 25, 2026  

---

## 1. Executive Summary

### The Problem
Currently, while the **Language Toggle** (`EN` / `ខ្មែរ`) exists in the top bar of the annotator workspace, clicking it changes the toggle label but **does not translate any text** on the annotator interface. 

The entire `Annotator.jsx` file contains hardcoded English strings. It does not import or call the `useTranslation()` hook from `react-i18next`. Furthermore, `Frontend/src/locales/en.json` and `km.json` only have 10 incomplete translation keys under the `"annotator"` section.

### The Objective
Make language switching fully functional across 100% of the Annotator Workspace. When an annotator toggles to **ខ្មែរ**, every UI element—including topbar headers, counters, sidebar search/tabs, image cards, viewer navigation, editor titles, buttons, tooltips, placeholders, and notification toasts—will immediately switch into natural, culturally accurate Khmer without requiring page reload.

---

## 2. Architecture & Design Principles

Following the project's design standards in [SKILL (2).md](../../Frontend/.agents/skills/my-custom-skill/SKILL%20%282%29.md):
- **Plain, Conversational Language:** Khmer translations should be natural terms commonly used in digital editing tools, avoiding rigid machine-translated phrasing.
- **Sentence Case & Clarity:** Avoid artificial uppercase/loud badges in English.
- **Dynamic Variable Interpolation:** Keep numbers and dataset indices dynamic using `{{count}}`, `{{current}}`, `{{total}}` (e.g., `Loaded {{current}} of {{total}}` -> `បានផ្ទុក {{current}} នៃ {{total}}`).

---

## 3. Comprehensive Dictionary Mapping

We will structure the translation keys in both `en.json` and `km.json` under an expanded `"annotator"` namespace:

| Key Path | English (`en.json`) | Khmer (`km.json`) | Context / Location |
| :--- | :--- | :--- | :--- |
| **Topbar & Stats** | | | |
| `annotator.workspaceTitle` | `Khmer OCR – Annotation Workspace` | `ខ្មែរ OCR – កន្លែងការងារចំណារពន្យល់` | Header Brand Title |
| `annotator.assigned` | `Assigned:` | `បានចាត់តាំង:` | Topbar Stat Label |
| `annotator.unsaved` | `Unsaved:` | `មិនទាន់រក្សាទុក:` | Topbar Stat Label |
| `annotator.completed` | `Completed:` | `បានបញ្ចប់:` | Topbar Stat Label |
| `annotator.adminDashboard` | `Admin Dashboard` | `ផ្ទាំងគ្រប់គ្រងរដ្ឋបាល` | Admin Nav Link |
| `annotator.signOut` | `Sign Out` | `ចាកចេញ` | Logout Button |
| `annotator.assignedTooltip` | `Total images assigned to you` | `ចំនួនរូបភាពសរុបដែលបានចាត់តាំងជូនអ្នក` | Stat Tooltip |
| `annotator.unsavedTooltip` | `Images awaiting your review` | `រូបភាពដែលរង់ចាំការពិនិត្យរបស់អ្នក` | Stat Tooltip |
| `annotator.completedTooltip`| `Completed ground-truth records` | `ទិន្នន័យពិតប្រាកដដែលបានបញ្ចប់` | Stat Tooltip |
| **Sidebar & Search** | | | |
| `annotator.searchPlaceholder` | `Search index, ID, book, or content...` | `ស្វែងរកតាមលេខលិបិក្រម លេខសម្គាល់ សៀវភៅ ឬខ្លឹមសារ...` | Search Input |
| `annotator.tabUnsaved` | `Unsaved ({{count}})` | `មិនទាន់រក្សាទុក ({{count}})` | Filter Tab |
| `annotator.tabSaved` | `Saved ({{count}})` | `បានរក្សាទុក ({{count}})` | Filter Tab |
| `annotator.imagesFound` | `{{count}} images found` | `រកឃើញ {{count}} រូបភាព` | Search Result Count |
| `annotator.batchSize` | `Batch: {{size}} per page` | `កញ្ចប់: {{size}} ក្នុងមួយទំព័រ` | Batch Size Badge |
| `annotator.loadedProgress` | `Loaded {{current}} of {{total}}` | `បានផ្ទុក {{current}} នៃ {{total}}` | Infinite Scroll Progress |
| `annotator.allLoaded` | `All assigned images loaded` | `បានផ្ទុកគ្រប់រូបភាពដែលបានចាត់តាំង` | Scroll Completion Badge |
| `annotator.loadingMore` | `Loading more images…` | `កំពុងផ្ទុករូបភាពបន្ថែម…` | Scroll Loading Spinner |
| **Image Cards (Sidebar)** | | | |
| `annotator.cardImageIndex` | `Image #{{id}}` | `រូបភាព #{{id}}` | Card Header |
| `annotator.cardBook` | `Book: {{bookId}}` | `សៀវភៅ: {{bookId}}` | Book ID Label |
| `annotator.statusCorrected`| `Corrected` | `បានកែសម្រួល` | Green Status Label |
| `annotator.statusPending` | `Unsaved` | `មិនទាន់រក្សាទុក` | Amber Status Label |
| **Center Viewer Panel** | | | |
| `annotator.activeHeader` | `Image #{{id}}` | `រូបភាព #{{id}}` | Main Viewer Image Number |
| `annotator.statusInDb` | `Corrected in Database` | `បានកែសម្រួលក្នុងមូលដ្ឋានទិន្នន័យ` | Database Status Badge |
| `annotator.btnPrev` | `Previous` | `រូបភាពមុន` | Prev Navigation Button |
| `annotator.btnNext` | `Next Image` | `រូបភាពបន្ទាប់` | Next Navigation Button |
| `annotator.viewerZoomTip` | `Scroll to zoom` | `រមូរដើម្បីពង្រីក` | Canvas Overlay Hint |
| `annotator.viewerPanTip` | `Drag to pan` | `អូសដើម្បីរំកិល` | Canvas Overlay Hint |
| `annotator.btnFit` | `Fit` | `សមស្រប` | Canvas Fit Zoom Button |
| `annotator.viewerLoading` | `Loading image from storage…` | `កំពុងទាញយករូបភាពពីកន្លែងផ្ទុក…` | Image Canvas Loader |
| **Ground-Truth Editor Panel** | | | |
| `annotator.editorTitle` | `GROUND-TRUTH TEXT (KHMER)` | `អត្ថបទពិតប្រាកដ (ភាសាខ្មែរ)` | Transcription Header |
| `annotator.showOriginal` | `Show Original OCR` | `បង្ហាញ OCR ដើម` | OCR Diff Toggle |
| `annotator.hideOriginal` | `Hide Original OCR` | `លាក់ OCR ដើម` | OCR Diff Toggle |
| `annotator.decreaseFont` | `Decrease font size` | `បន្ថយទំហំអក្សរ` | Font Tooltip |
| `annotator.increaseFont` | `Increase font size` | `បង្កើនទំហំអក្សរ` | Font Tooltip |
| `annotator.originalOcrRef` | `Original OCR Output (Reference)` | `លទ្ធផល OCR ដើម (ឯកសារយោង)` | Diff Box Header |
| `annotator.copyOriginal` | `Copy to Editor` | `ចម្លងទៅកន្លែងកែសម្រួល` | Quick Copy Button |
| `annotator.editorPlaceholder` | `Enter accurate Khmer ground-truth transcription here...` | `បញ្ចូលអត្ថបទចំណារពន្យល់ភាសាខ្មែរត្រឹមត្រូវនៅទីនេះ...` | Textarea Placeholder |
| `annotator.btnSave` | `Save Annotation` | `រក្សាទុកចំណារពន្យល់` | Primary Save Action |
| `annotator.btnSaving` | `Saving…` | `កំពុងរក្សាទុក…` | Saving In-Progress State |
| `annotator.shortcutHint` | `Ctrl + S to save to database` | `Ctrl + S ដើម្បីរក្សាទុកក្នុងមូលដ្ឋានទិន្នន័យ` | Keyboard Hint |
| **Toast Notifications & Errors** | | | |
| `annotator.toastSaveSuccess`| `Saved successfully!` | `បានរក្សាទុកដោយជោគជ័យ!` | Toast Success |
| `annotator.toastSaveError` | `Failed to save annotation: {{error}}` | `មិនអាចរក្សាទុកចំណារពន្យល់បានទេ: {{error}}` | Toast Error |
| `annotator.toastEmpty` | `Please enter transcribed text before saving.` | `សូមបញ្ចូលអត្ថបទមុនពេលរក្សាទុក។` | Validation Toast |
| `annotator.emptyNoAssignments`| `No image ranges assigned yet. Contact your administrator.` | `មិនទាន់មានកញ្ចប់រូបភាពចាត់តាំងនៅឡើយទេ។ សូមទាក់ទងអ្នកគ្រប់គ្រង។` | Empty State |
| `annotator.emptyFilterList` | `No {{filter}} images found.` | `រកមិនឃើញរូបភាព{{filter}}ឡើយ។` | Filter Empty State |

---

## 4. Implementation Steps

### Step 1: Update Translation Files
- Enrich `Frontend/src/locales/en.json` with the complete key-value dictionary above.
- Enrich `Frontend/src/locales/km.json` with the matching Khmer translations.

### Step 2: Integrate `useTranslation` in `Annotator.jsx`
- Import `useTranslation` from `react-i18next`:
  ```javascript
  import { useTranslation } from 'react-i18next';
  ```
- Initialize the hook inside the component:
  ```javascript
  const { t } = useTranslation();
  ```
- Replace all raw string occurrences across the JSX with `t('annotator.<key>')`.

### Step 3: Localize Dynamic Interpolation & Formats
- Update counters and interpolations, e.g.:
  ```jsx
  <span>{t('annotator.loadedProgress', { current: items.length, total: pagination.totalFiltered })}</span>
  ```
- Ensure Khmer numbers or dynamic IDs interpolate cleanly without breaking layout.

### Step 4: Localize Toast Feedback
- Update `toast.success(t('annotator.toastSaveSuccess'))` and `toast.error(...)` calls.

---

## 5. Verification & Testing Checklist

- [ ] **Instant Language Toggle:** Switching between `EN` and `ខ្មែរ` changes all texts immediately without page refresh.
- [ ] **No Raw String Gaps:** Verify headers, tabs, search placeholders, canvas zoom controls, textarea hints, and toasts.
- [ ] **Khmer Font Rendering:** Ensure Khmer characters render cleanly using `Koh Santepheap` or project font stack without clipping or layout shifts.
- [ ] **State Preservation:** Changing language does not lose unsaved edits in the transcription textarea or reset current image zoom/pan state.
- [ ] **Production Build Check:** Run `npm run build` to confirm zero lint or compilation errors.
