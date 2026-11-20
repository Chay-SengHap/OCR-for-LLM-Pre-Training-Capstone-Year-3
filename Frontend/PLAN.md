# Frontend Workspace Refactor Plan (`Annotator.jsx` & `Reviewer.jsx`)

## Goal
Decompose `Frontend/src/pages/annotator/Annotator.jsx` (~1,669 lines) and `Frontend/src/pages/reviewer/Reviewer.jsx` (~1,656 lines) into small, focused hooks and components—sharing duplicated canvas, resizer, and sidebar-toggle logic—while preserving **100% backward compatibility** with all existing features, keyboard shortcuts, socket events, and CSS styling.

---

## Target Directory Structure

```text
Frontend/src/
├── hooks/
│   ├── useSidebarToggle.js          # Step 1a: Ctrl+B / Cmd+B + localStorage persistence
│   ├── useCanvasZoomPan.js          # Step 1b: Wheel zoom, drag pan, double-click & + / - / 0 keys
│   └── useSplitPaneResize.js        # Step 1c: Vertical split-pane drag resizing
├── components/
│   └── workspace/
│       └── DocumentImageViewer.jsx  # Step 2: Shared zoomable/pannable image canvas + floating toolbar
└── pages/
    ├── annotator/
    │   ├── Annotator.jsx            # Orchestrator (~500–600 lines after extraction)
    │   └── components/
    │       ├── AnnotatorSidebar.jsx       # Step 3a: Search, filter tabs, item list, infinite scroll
    │       ├── AnnotatorTextPanel.jsx     # Step 4a: Header, revision strip, original OCR, StructuredEditor, footer
    │       └── RevisionFeedbackModal.jsx  # Step 5a: Annotator's revision messages dialog
    └── reviewer/
        ├── Reviewer.jsx             # Orchestrator (~550–650 lines after extraction)
        └── components/
            ├── ReviewerSidebar.jsx        # Step 3b: Admin annotator select, search, filter tabs, cards, pagination
            ├── ReviewerVerifyPanel.jsx    # Step 4b: Annotator info, feedback banner, original OCR, StructuredEditor, footer
            ├── AdminAnnotatorHub.jsx      # Step 5b: Admin annotator directory grid (when no annotator selected)
            ├── AnnotatorPickerModal.jsx   # Step 5c: Admin quick-switch modal
            └── RequestRevisionModal.jsx   # Step 5d: Revision notes submission modal
```

> **CSS Strategy:** Keep `Annotator.css` and `Reviewer.css` intact and continue using their existing class names during this refactor so zero visual regressions occur. Optionally pass `classPrefix` or `classes` props to shared components where `Annotator.css` and `Reviewer.css` differ (e.g., `.viewer-zoom-toolbar` vs `.reviewer-zoom-toolbar`).

---

## Backward Compatibility Checklist (Must Not Break)

- **Keyboard shortcuts:**
  - `Ctrl+B` / `Cmd+B` (including Khmer layout via `e.code === 'KeyB'`, ignoring `Alt`/`Shift`/repeat/open modals)
  - `Ctrl+S` / `Cmd+S` in Annotator
  - `Ctrl+Enter` / `Cmd+Enter`, `Alt+R`, `ArrowLeft` / `ArrowRight` (when not in `INPUT`/`TEXTAREA`) in Reviewer
  - `+` / `=` / `-` / `_` / `0` zoom keys (when not editing text) in Annotator
- **Canvas interactions:** Cursor-centered non-passive wheel/pinch zoom (`30%`–`800%`), left/middle mouse drag pan, double-click to reset zoom/pan, stale R2 presigned URL `onError` refresh in Annotator.
- **Real-time WebSockets:** All `socket.on` / `socket.off` handlers remain in `Annotator.jsx` and `Reviewer.jsx` (and use the same refs so silent merges never interrupt active editing).
- **Persistence:** `localStorage` keys `annotator_sidebar_collapsed` and `reviewer_sidebar_collapsed` remain unchanged.

---

## Step-by-Step Execution Order

### Step 1: Extract Shared Custom Hooks (`Frontend/src/hooks/`)

#### Step 1a — `Frontend/src/hooks/useSidebarToggle.js`
Extracts `isSidebarCollapsed`, `toggleSidebar`, and the `Ctrl+B` / `Cmd+B` `window` keydown listener.

- **Parameters:**
  ```js
  useSidebarToggle({
    storageKey,        // string: 'annotator_sidebar_collapsed' | 'reviewer_sidebar_collapsed'
    isBlocked = false, // boolean: true when a modal is open (e.g. isMessageModalOpen)
  })
  ```
- **Returns:**
  ```js
  {
    isSidebarCollapsed, // boolean
    toggleSidebar,      // () => void (memoized with useCallback)
  }
  ```
- **Behavior:** Reads/writes `localStorage` inside `try/catch`; registers `keydown` checking `!isBlocked && !e.repeat`, `(e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey`, and `e.key.toLowerCase() === 'b' || (e.code === 'KeyB' && !/^[a-z]$/i.test(e.key))`.

#### Step 1b — `Frontend/src/hooks/useCanvasZoomPan.js`
Extracts zoom/pan state (`zoom`, `pan`, `isDragging`), refs (`zoomRef`, `panRef`), non-passive `wheel` listener, `window` `mousemove`/`mouseup` pan listeners, and optional keyboard zoom shortcuts (`+`, `-`, `0`).

- **Parameters:**
  ```js
  useCanvasZoomPan({
    containerRef,               // React ref to the canvas container element
    resetDeps = [],             // array (e.g. [activeItem?.id]) to trigger wheel listener re-bind
    enableKeyboardShortcuts = false, // true for Annotator, false for Reviewer
    toolbarSelector = 'button', // selector ignored on mousedown/dblclick (e.g. '.viewer-zoom-toolbar')
  })
  ```
- **Returns:**
  ```js
  {
    zoom,                   // number (30..800, default 100)
    pan,                    // { x: number, y: number }
    isDragging,             // boolean
    handleZoomIn,           // () => void
    handleZoomOut,          // () => void
    handleResetZoom,        // () => void
    handleMouseDownPan,     // (e) => void
    handleCanvasDoubleClick // (e) => void
  }
  ```
- **Note:** Both `Annotator.jsx` and `Reviewer.jsx` reset zoom/pan (`handleResetZoom()`) inside their `useEffect` when `activeItem?.id` changes.

#### Step 1c — `Frontend/src/hooks/useSplitPaneResize.js`
Extracts `panelWidth`, `isResizing`, `handleMouseDownResize`, and `window` `mousemove`/`mouseup` resize listeners.

- **Parameters:**
  ```js
  useSplitPaneResize({
    containerRef,        // React ref to viewerBodyRef / splitContainerRef
    initialWidth = 480,  // 500 in Annotator, 480 in Reviewer
    minWidth = 260,      // 260 in Annotator, 280 in Reviewer
    minOtherPanelWidth = 200, // 200 in Annotator, 250 in Reviewer
  })
  ```
- **Returns:**
  ```js
  {
    panelWidth,            // number
    isResizing,            // boolean
    handleMouseDownResize, // (e) => void
  }
  ```

- **Step 1 Verification:** Wire all 3 hooks into `Annotator.jsx` and `Reviewer.jsx`, remove the duplicated inline hook code, and run `npx.cmd eslint src/hooks src/pages/annotator/Annotator.jsx src/pages/reviewer/Reviewer.jsx`. **[COMPLETED]**

---

### Step 2: Extract Shared `DocumentImageViewer.jsx` (`Frontend/src/components/workspace/DocumentImageViewer.jsx`) **[COMPLETED]**

Replaces the left image canvas + floating zoom toolbar in both `Annotator.jsx` (lines ~1380–1470) and `Reviewer.jsx` (lines ~1120–1205).

- **Props:**
  ```js
  {
    containerRef,           // ref passed to useCanvasZoomPan
    imageUrl,               // string | undefined
    imageAlt,               // string
    fallbackContent,        // ReactNode (e.g. path fallback or loading text)
    onImageError,           // optional (e) => void (used by Annotator for stale R2 URL refresh)
    fetchPriority,          // optional string ('high' in Annotator)
    zoom,                   // number
    pan,                    // { x, y }
    isDragging,             // boolean
    onMouseDownPan,         // (e) => void
    onDoubleClick,          // (e) => void
    onZoomIn,               // () => void
    onZoomOut,              // () => void
    onResetZoom,            // () => void
    hintBadge,              // optional ReactNode (Annotator's zoom/pan tip badge)
    labels: {
      zoomOutTitle,
      zoomInTitle,
      resetZoomTitle,
      fitTitle,
      fitLabel,
    },
    classes: {              // preserves exact CSS class names from Annotator.css / Reviewer.css
      panel,                // 'viewer-img-panel' | 'reviewer-canvas-area'
      dragging,             // 'is-dragging' | 'dragging'
      viewport,             // 'viewer-img-viewport' | 'reviewer-img-viewport'
      image,                // 'viewer-img' | 'reviewer-image'
      toolbar,              // 'viewer-zoom-toolbar' | 'reviewer-zoom-toolbar'
      zoomBtn,              // 'zoom-btn' | 'rev-zoom-btn'
      zoomLabelBtn,         // 'zoom-label-btn' | 'rev-zoom-label-btn'
      zoomDivider,          // 'zoom-divider' | 'rev-zoom-divider'
      fitBtn,               // 'fit-btn' | 'rev-fit-btn'
    },
  }
  ```

- **Step 2 Verification:** Replace the canvas JSX in both `Annotator.jsx` and `Reviewer.jsx` with `<DocumentImageViewer ... />` and run ESLint.

---

### Step 3: Extract Page Sidebars **[COMPLETED]**

#### Step 3a — `Frontend/src/pages/annotator/components/AnnotatorSidebar.jsx`
- **Props:**
  ```js
  {
    isCollapsed,          // boolean
    searchQuery,          // string
    onSearchChange,       // (val: string) => void
    isOutOfRange,         // boolean
    searchedIndex,        // number | null
    assignedRanges,       // string[]
    filter,               // 'unsaved' | 'saved'
    onFilterChange,       // (nextFilter) => void
    stats,                // { total, completed, unsaved }
    pagination,           // { page, limit, totalFiltered, totalPages }
    loading,              // boolean
    loadingMore,          // boolean
    displayedItems,       // array
    activeKey,            // number | null
    onSelectItem,         // (id: number) => void
    canLoadMore,          // boolean
    sentinelRef,          // React ref
    autoFetchCount,       // number
    onLoadMore,           // () => void
    onImageError,         // (item) => void
    getItemStatus,        // (item) => { label, className }
  }
  ```

#### Step 3b — `Frontend/src/pages/reviewer/components/ReviewerSidebar.jsx`
- **Props:**
  ```js
  {
    isCollapsed,            // boolean
    isAdmin,                // boolean
    selectedAnnotatorId,    // string
    availableAnnotators,    // array
    onSelectAnnotator,      // (annId) => void
    searchQuery,            // string
    onSearchChange,         // (val: string) => void
    filter,                 // 'to_review' | 'reviewed'
    onFilterChange,         // (nextFilter) => void
    stats,                  // { toReview, reviewed, pending, approved, ... }
    loading,                // boolean
    loadingMore,            // boolean
    items,                  // array
    activeItem,             // object | null
    onSelectItem,           // (item) => void
    pagination,             // { page, limit, totalFiltered, totalPages }
    onLoadMore,             // () => void
    getStatusBadge,         // (status, t) => { label, className }
  }
  ```

- **Step 3 Verification:** Wire both sidebars into their parent pages, confirm `Ctrl+B` and active-item `scrollIntoView` work, and run ESLint.

---

### Step 4: Extract Right-Hand Editor Panels **[COMPLETED]**

#### Step 4a — `Frontend/src/pages/annotator/components/AnnotatorTextPanel.jsx`
- **Props:**
  ```js
  {
    width,               // number (textPanelWidth)
    activeItem,          // object
    transcription,       // string
    onTranscriptionChange, // (val: string) => void
    originalText,        // string
    showOriginal,        // boolean
    onToggleOriginal,    // () => void
    onResetToOriginal,   // () => void
    fontSize,            // number
    onFontSizeChange,    // (updater) => void
    editorRef,           // React ref (textEditorRef)
    hasPrevItem,         // boolean
    hasNextItem,         // boolean
    loadingMore,         // boolean
    onPrev,              // () => void
    onNext,              // () => void
    isSaving,            // boolean
    saveMessage,         // string
    onSave,              // () => void
  }
  ```

#### Step 4b — `Frontend/src/pages/reviewer/components/ReviewerVerifyPanel.jsx`
- **Props:**
  ```js
  {
    width,               // number (textPanelWidth)
    activeItem,          // object
    editedText,          // string
    onEditedTextChange,  // (val: string) => void
    showOriginal,        // boolean
    onToggleOriginal,    // () => void
    fontSize,            // number
    onFontSizeChange,    // (updater) => void
    hasPrev,             // boolean
    hasNext,             // boolean
    onPrev,              // () => void
    onNext,              // () => void
    isSubmitting,        // boolean
    onOpenRevisionModal, // () => void
    onApprove,           // () => void
    getStatusBadge,      // (status, t) => { label, className }
  }
  ```

---

### Step 5: Extract Modals & Admin Hub Directory **[COMPLETED]**

#### Step 5a — `Frontend/src/pages/annotator/components/RevisionFeedbackModal.jsx`
- **Props:** `{ isOpen, onClose, revisionMessages, onJumpToRevision }`

#### Step 5b — `Frontend/src/pages/reviewer/components/AdminAnnotatorHub.jsx`
- **Props:**
  ```js
  {
    availableAnnotators, // array
    filteredAnnotators,  // array
    isLoadingAnnotators, // boolean
    annotatorSearch,     // string
    onSearchChange,      // (val: string) => void
    hubFilter,           // 'ALL' | 'PENDING' | 'APPROVED'
    onHubFilterChange,   // (val) => void
    onSelectAnnotator,   // (annId) => void
    AvatarComponent,     // Avatar component (or move Avatar into a shared/local file)
  }
  ```

#### Step 5c — `Frontend/src/pages/reviewer/components/AnnotatorPickerModal.jsx`
- **Props:**
  ```js
  {
    isOpen,
    onClose,
    selectedAnnotatorId,
    annotatorSearch,
    onSearchChange,
    isLoadingAnnotators,
    filteredAnnotators,
    onSelectAnnotator,
  }
  ```

#### Step 5d — `Frontend/src/pages/reviewer/components/RequestRevisionModal.jsx`
- **Props:**
  ```js
  {
    isOpen,
    onClose,
    activeItem,
    revisionNotes,
    onNotesChange,
    isSubmitting,
    onSubmit,
  }
  ```

---

## Final Verification (After Step 5)
1. Run ESLint on all new and modified files:
   ```bash
   cd Frontend && npx eslint src/hooks src/components/workspace src/pages/annotator src/pages/reviewer
   ```
2. Run `npm run dev` (or `npm run build` once `@zip.js/zip.js` is installed) and manually smoke-test:
   - `Ctrl+B` collapse/expand in both Annotator and Reviewer (including while typing in `StructuredEditor`).
   - Wheel zoom, drag pan, double-click reset, and split-pane resizing.
   - `Ctrl+S` save in Annotator; `Ctrl+Enter` approve & `Alt+R` revision modal in Reviewer.
