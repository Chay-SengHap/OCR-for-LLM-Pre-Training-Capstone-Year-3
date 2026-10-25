# Implementation Plan: Image Search by Assigned Index

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Target Components:**  
- Frontend: `Frontend/src/pages/annotator/Annotator.jsx` & `Annotator.css`  
- Backend: `Backend/controller/imageController.js`  
**Status:** Plan Phase (Draft)  
**Date:** October 25, 2026  

---

## 1. Executive Summary

### The Problem
Annotators are assigned discrete index windows from the sequential Khmer dataset (e.g., indices `#11` to `#20`). In the workspace, each item is distinctly labeled by its sequential dataset index: `Image #11`, `Image #12`, etc.

However, searching by index currently has critical shortcomings:
1. **Pound Sign `#` Parsing Failure:** If an annotator types `#11` or `# 11` (the exact visual text on the screen), JavaScript's `parseInt("#11", 10)` returns `NaN`. The search query fails to match `id: 11` and falls back to text substring matching on book metadata and transcription content.
2. **Diluted Substring Matches:** If an annotator types `11`, the query searches `{ id: 11 }` alongside `{ content: { contains: "11" } }`. If other images have "11" in their transcription text, those irrelevant images are returned alongside the actual Image #11.
3. **No Direct Selection / Jump:** After searching an index, the user still has to manually click the card in the sidebar to load it into the canvas and editor.
4. **Lack of Range Boundary Feedback:** If an annotator types an index outside their assigned boundary (e.g. typing `55` when assigned `11–20`), the system returns an empty list without informing them whether that index belongs to another annotator or is invalid.

### The Objective
Implement **smart index search & direct navigation** so annotators can type any index format (`11`, `#11`, `# 11`, `image 11`) to immediately locate, select, and view that assigned image, with clear boundary validation and feedback.

---

## 2. Technical Architecture & Workflow

```
User types in Search Bar: " #11 "
                  │
                  ▼
[Frontend: Smart Index Extraction]
Regex: /^(?:image\s*#?|#)?\s*(\d+)$/i
Parsed Index: 11
                  │
     ┌────────────┴────────────┐
     ▼                         ▼
[Within Assigned Range?]   [Outside Assigned Range?]
(e.g., 11 in 11..20: YES)   (e.g., 55 in 11..20: NO)
     │                         │
     │                         ▼
     │                   Show Inline Feedback:
     │                   "Image #55 is outside your assigned
     │                    range (Indices 11–20)."
     ▼
[Step 1: Check In-Memory Sidebar Items]
Does `items` already contain item with id === 11?
     │
     ├─► [YES] (Instant - 0ms latency)
     │   • Set `activeKey = 11`
     │   • Scroll sidebar card into view
     │   • Load canvas & transcription immediately
     │
     └─► [NO] (Fetch from Backend API)
         • Request: GET `/api/images?search=11`
         • Backend prioritizes exact `id` match
         • Returns Image #11 payload
         • Prepend/select Image #11 in viewer
```

---

## 3. Detailed File Modification Tasks

### Task 1: Backend Controller (`Backend/controller/imageController.js`)
- **Target Function:** `getImages(req, res)`
- **Improvements:**
  1. **Sanitize Index Extraction:**
     ```javascript
     // Clean input: extract clean digits from strings like "#11", "# 11", "image 11"
     const indexMatch = search.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
     const exactIndex = indexMatch ? parseInt(indexMatch[1], 10) : null;
     ```
  2. **Exact Index Priority Query:**
     If `exactIndex` is detected:
     - Check whether `exactIndex` falls within any of the user's `rangeConditions` (`a.startIndex <= exactIndex && exactIndex <= a.endIndex`).
     - If inside assigned range: Prioritize matching `{ id: exactIndex }` ahead of loose content substrings.
     - Include meta in JSON response: `{ isExactIndexMatch: true, searchedIndex: exactIndex }`.
  3. **Preserve General Search:**
     If the query is not a single index (e.g. Khmer words or book IDs), retain full text search across `content`, `bookId`, and `path`.

---

### Task 2: Frontend Logic (`Frontend/src/pages/annotator/Annotator.jsx`)
- **Improvements:**
  1. **Client-Side Quick Jump:**
     - When `searchQuery` matches `/^(?:image\s*#?|#)?\s*(\d+)$/i`:
     - Inspect the annotator's assigned ranges (`assignedRanges`).
     - If the number is within range:
       - Check if that image is already loaded in `items`. If yes, immediately activate it:
         ```javascript
         setActiveKey(matchedItem.id);
         setTranscription(matchedItem.annotation?.correctedContent || matchedItem.content || '');
         ```
       - Smooth-scroll the corresponding card in the sidebar:
         ```javascript
         document.getElementById(`item-${matchedItem.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
         ```
  2. **Boundary Validation Notice:**
     - If the annotator types an index outside their assigned windows (e.g. typing `45` when assigned `11–20`):
     - Display an informative helper badge under the search bar:
       *"Image #45 is outside your assigned partition (#11 — #20)."*
  3. **Search Bar Input Enhancements:**
     - Update placeholder:
       - English: `"Search index (#11), book, or content..."`
       - Khmer: `"ស្វែងរកតាមលេខលិបិក្រម (#11) សៀវភៅ ឬខ្លឹមសារ..."`
     - Add a clean clear `(X)` icon button when text is present to reset search with one click.

---

### Task 3: Visual Polish & Styling (`Frontend/src/pages/annotator/Annotator.css`)
- **Styling Details:**
  1. **Search Clear Button:**
     Position a subtle cross icon (`X`) inside the right edge of `.sidebar-search-input`.
  2. **Active Search Match Highlight:**
     When an item matches the searched index, apply a subtle highlight border `--brand` on the sidebar item card.
  3. **Index Range Notice Banner:**
     Add styling for `.search-boundary-notice` with subtle amber/warning tokens when an index is outside bounds.

---

## 4. Test Scenarios & Acceptance Criteria

| Scenario | Input Query | Expected Result |
| :--- | :--- | :--- |
| **Numeric Index** | `11` | Finds Image #11, loads into viewer and editor. |
| **Pound Index** | `#11` | Parses as 11, strips `#`, loads Image #11 without failing to `NaN`. |
| **Spaced Pound** | `# 11` | Parses as 11, loads Image #11. |
| **Prefix Image** | `Image #11` / `image 11` | Parses as 11, loads Image #11. |
| **Out-of-Bounds Index** | `99` (when assigned `11–20`) | Shows boundary notice: `Image #99 is outside your assigned range (#11 — #20).` |
| **Text Query** | `វត្តភ្នំ` (Khmer word) | Executes normal substring search across transcription content. |
| **Clear Action** | Click `(X)` | Clears search input, restores full assigned image list. |

---

## 5. Verification Checklist

- [ ] **Exact Index Match:** Typing `#11` immediately matches `id: 11` rather than failing as `NaN`.
- [ ] **No Content Pollution:** Searching `11` does not bring up unrelated images whose text contains the digits "11".
- [ ] **Direct Focus:** The matched image card is automatically selected in the sidebar and loaded in the editor.
- [ ] **Boundary Warning:** Clear, friendly message when searching an index outside the user's assignment.
- [ ] **Multi-Language Support:** Search placeholder and boundary notices adapt when toggling between English and Khmer.
- [ ] **Production Build Check:** Run `npm run build` to verify zero build errors.
