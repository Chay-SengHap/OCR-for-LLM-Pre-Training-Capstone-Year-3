# Implementation Plan: Reviewer Revision Messages & Annotator Inbox

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Branch:** `message`  
**Target Components:**
- Backend:
  - `Backend/controller/imageController.js` (`getImages`, `getRevisionMessages`, `saveReviewDecision`)
  - `Backend/routes/imageRoutes.js` (Route for `/api/images/revisions`)
- Frontend:
  - `Frontend/src/pages/annotator/Annotator.jsx` (Topbar message button, inbox modal/drawer, in-editor feedback banner, socket listener)
  - `Frontend/src/pages/annotator/Annotator.css` (Message icon, unread badge, message list card, alert banner)
  - `Frontend/src/locales/en.json` & `Frontend/src/locales/km.json` (i18n translation strings)
**Status:** Completed (Implemented & Verified)  
**Date:** October 27, 2026  

---

## 1. Executive Summary & Objective

### The Problem
When a peer reviewer reviews an image and decides it requires changes, they select **"Request Revision"** (`NEEDS_REVISION`) and enter specific revision feedback (e.g., *"Line 3 is missing subscript COENG KA, please check original image"*).

While the database stores `reviewNotes`, `reviewerId`, and `status = "NEEDS_REVISION"`:
1. **No Delivery to Annotator:** The annotator does not receive any direct notification, inbox message, or alert indicating an image was rejected or flagged.
2. **Missing Notes in API:** The main annotator fetch query (`GET /api/images`) omits `reviewNotes` from the returned item payload, meaning annotators cannot see why the image was flagged even if they open it.
3. **No Direct Navigation:** Annotators have no centralized place to see all images awaiting their revision and quickly jump to them.

### The Objective
1. Add a **Message / Notifications button** in the Annotator topbar **strictly between the Theme Toggle and the Language Toggle**:
   ```
   [ThemeToggle (Dark/Light)]  ➔  [MessageButton (🔔/💬 with Badge)]  ➔  [LanguageToggle (EN/KM)]
   ```
2. Build a dedicated **Revision Feedback Modal/Drawer** that lists all active revision requests from peer reviewers with reviewer names, timestamps, feedback notes, and a 1-click **"Jump to Image"** button.
3. Display an **In-Editor Revision Banner** directly above the transcription editor when editing an image with status `NEEDS_REVISION`, showing the reviewer's exact instructions.
4. Provide **Real-Time WebSocket alerts** so annotators are immediately notified when a reviewer requests a revision.

---

## 2. Architecture & Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as Peer Reviewer
    participant API as Backend (imageController)
    participant DB as PostgreSQL (Prisma)
    participant WS as Socket.IO
    actor Annotator as Annotator

    Reviewer->>API: POST /api/images/reviews/decision (NEEDS_REVISION + notes)
    API->>DB: Upsert Annotation (status: NEEDS_REVISION, reviewNotes: notes, reviewerId)
    API->>WS: Broadcast review_decision_saved (imageId, annotatorId, notes, reviewerName)
    WS-->>Annotator: Real-time event received (Toast alert + Badge increments)
    
    Annotator->>API: GET /api/images/revisions
    API-->>Annotator: List of unresolved revision requests
    
    Annotator->>Annotator: Clicks Message Button (between Theme & Language)
    Annotator->>Annotator: Opens Revision Inbox Modal & clicks "Fix Image #14"
    Annotator->>Annotator: Loads Image #14 with In-Editor Feedback Banner
    Annotator->>API: POST /api/images/save-annotation (status: COMPLETED)
    API->>DB: Updates Annotation to COMPLETED (cleared from revision list)
```

---

## 3. Topbar Button & UI Placement

In `Frontend/src/pages/annotator/Annotator.jsx` (lines 823–828):

```jsx
// Current layout:
<div className="annotator-topbar-right">
    <div className="annotator-topbar-actions">
        <ThemeToggle />
        <LanguageToggle />
    </div>
...
```

### Proposed Placement:
```jsx
// New layout:
<div className="annotator-topbar-right">
    <div className="annotator-topbar-actions">
        <ThemeToggle />
        
        {/* Revision Message / Notification Button */}
        <button
            type="button"
            className="annotator-msg-btn"
            onClick={() => setIsMessageModalOpen(true)}
            title={t('annotator.reviewMessages', 'Revision Feedback')}
            aria-label="Review Messages"
        >
            <MessageSquare size={17} />
            {revisionMessages.length > 0 && (
                <span className="annotator-msg-badge">
                    {revisionMessages.length > 99 ? '99+' : revisionMessages.length}
                </span>
            )}
        </button>

        <LanguageToggle />
    </div>
...
```

---

## 4. Feature Specifications

### 4.1 Topbar Message Button & Badge
- **Icon:** `MessageSquare` (from `lucide-react`) or `Mail`.
- **Badge:** A vibrant pill badge (`#ef4444` red or `#f59e0b` amber) showing the count of unresolved revisions.
  - Pulses gently on initial receipt via CSS animation (`@keyframes pulse-badge`).
  - Hides automatically when count is `0`.

### 4.2 Revision Messages Modal / Drawer
When the user clicks the Message button, an elegant modal/slide-over drawer opens:
- **Header:**
  - Title: **"Review Feedback"** (or **"Revisions Requested"**).
  - Unresolved count counter (e.g. `3 images need attention`).
  - Close button (`X` / Esc key / backdrop click).
- **Empty State:**
  - When `count === 0`: Friendly illustration/icon with text: *"No revisions requested! All your saved annotations are approved or awaiting peer review."*
- **Message List Items:**
  For each image with `status === "NEEDS_REVISION"`:
  1. **Header Row:** `Image #{id}` badge + Review timestamp (e.g. `12 minutes ago`).
  2. **Reviewer Identity:** `Reviewed by {reviewerName}`.
  3. **Feedback Quote Box:** The reviewer's note formatted in a styled quote bubble with warning border:
     > *"Line 2 word 3 is missing subscript 'ត្រីស័ព្ទ' (U+17C9). Please verify against image scan."*
  4. **Action Button:** **"Fix Image #{id}"** (`ArrowRight` icon).
     - Clicking this button:
       1. Automatically switches annotator tab to **"Unsaved"** (where revision items reside).
       2. Selects `Image #{id}` and loads its canvas scan + transcription.
       3. Closes the modal.
       4. Scrolls the sidebar card into view.

### 4.3 In-Editor Feedback Banner
When an annotator is actively editing an image with `status === 'NEEDS_REVISION'`:
- Render an attention banner above the transcription editor:
  ```
  ┌────────────────────────────────────────────────────────────────────────┐
  │ ⚠️  Reviewer Revision Note:                                            │
  │ "Line 2 word 3 is missing subscript. Please check."                   │
  │ — Reviewed by Socheat (10:15 AM)                                       │
  └────────────────────────────────────────────────────────────────────────┘
  ```
- This ensures annotators don't have to keep switching back and forth between the message modal and the editor while making fixes.

### 4.4 Resolving Messages
- When the annotator corrects the transcription and clicks **"Save Annotation"**:
  - The status is updated back to `COMPLETED` (`SAVED` in UI).
  - The image automatically clears from the revision list.
  - The badge count decrements immediately without requiring a full page refresh.

---

## 5. Technical Implementation Steps

### Phase 1: Backend Updates

#### 1.1 Update `getImages` in `Backend/controller/imageController.js`
Include `reviewNotes`, `reviewedAt`, and reviewer name in the returned items:
```javascript
// In imageController.js -> getImages query:
prisma.image.findMany({
  where: whereCondition,
  include: {
    annotation: {
      include: {
        reviewer: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      }
    }
  },
  ...
})

// In returned items mapping:
return {
  id: img.id,
  ...
  status: img.annotation?.status || "PENDING",
  reviewNotes: img.annotation?.reviewNotes || null,
  reviewedAt: img.annotation?.reviewedAt || null,
  reviewerName: img.annotation?.reviewer
    ? `${img.annotation.reviewer.firstName || ''} ${img.annotation.reviewer.lastName || ''}`.trim() || img.annotation.reviewer.username
    : null,
};
```

#### 1.2 Add Dedicated Revision Endpoint `GET /api/images/revisions`
Create `getMyRevisionMessages(req, res)` in `Backend/controller/imageController.js`:
- Finds all images assigned to the logged-in annotator where `annotation.status === 'NEEDS_REVISION'`.
- Returns an array of revision message cards:
  ```json
  {
    "count": 2,
    "revisions": [
      {
        "imageId": 14,
        "reviewNotes": "Missing subscript on line 2",
        "reviewedAt": "2026-10-27T10:15:00.000Z",
        "reviewerName": "Socheat V.",
        "bookId": "KH-DOC-01"
      }
    ]
  }
  ```
- Register in `Backend/routes/imageRoutes.js`:
  ```javascript
  router.get("/revisions", authenticate, getMyRevisionMessages);
  ```

#### 1.3 Enhance WebSocket Broadcast
In `saveReviewDecision` (`Backend/controller/imageController.js`):
Ensure the emitted `review_decision_saved` payload includes:
- `imageId`: number
- `decision`: "NEEDS_REVISION" | "APPROVED"
- `notes`: string
- `reviewerName`: string
- `targetAnnotatorId`: string (the assignee of this image)

---

### Phase 2: Frontend Implementation

#### 2.1 State & Fetching in `Frontend/src/pages/annotator/Annotator.jsx`
1. **New States:**
   ```javascript
   const [revisionMessages, setRevisionMessages] = useState([]);
   const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
   ```
2. **Fetch Function:**
   ```javascript
   const fetchRevisionMessages = async () => {
     try {
       const res = await api.get('/images/revisions');
       if (res.data?.revisions) {
         setRevisionMessages(res.data.revisions);
       }
     } catch (err) {
       console.error("Failed to fetch revision messages:", err);
     }
   };
   ```
3. **Real-Time Socket Listener:**
   ```javascript
   useEffect(() => {
     const handleReviewDecision = (payload) => {
       if (payload.decision === 'NEEDS_REVISION') {
         fetchRevisionMessages();
         toast((t) => (
           <div className="flex items-center gap-2">
             <span>🔔 <strong>Image #{payload.imageId}</strong> needs revision: "{payload.notes}"</span>
           </div>
         ), { duration: 6000, icon: '⚠️' });
       } else if (payload.decision === 'APPROVED') {
         // Also update locally if currently displayed
         fetchRevisionMessages();
       }
     };

     socket.on('review_decision_saved', handleReviewDecision);
     return () => socket.off('review_decision_saved', handleReviewDecision);
   }, []);
   ```

#### 2.2 Topbar Button Markup
Insert `<button className="annotator-msg-btn">` precisely between `<ThemeToggle />` and `<LanguageToggle />`.

#### 2.3 Modal Component Markup
Render `RevisionMessagesModal` when `isMessageModalOpen === true`:
- List of cards with "Jump to Image" button.
- "Jump to Image" invokes a helper:
  ```javascript
  const handleJumpToRevision = (imageId) => {
    setIsMessageModalOpen(false);
    if (activeTab !== 'unsaved') {
      setActiveTab('unsaved');
    }
    // Search or select Image #imageId directly
    setSearchQuery(String(imageId));
  };
  ```

#### 2.4 In-Editor Banner Markup
In `Annotator.jsx` right above the transcription input container:
```jsx
{activeItem?.status === 'NEEDS_REVISION' && activeItem?.reviewNotes && (
  <div className="annotator-revision-banner">
    <div className="annotator-revision-banner-header">
      <AlertTriangle size={16} />
      <span>Reviewer Revision Feedback</span>
      {activeItem.reviewerName && <span className="reviewer-tag">by {activeItem.reviewerName}</span>}
    </div>
    <p className="annotator-revision-banner-text">"{activeItem.reviewNotes}"</p>
  </div>
)}
```

---

### Phase 3: Styling (`Annotator.css`)

```css
/* Topbar Message Button */
.annotator-msg-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid var(--border-color, rgba(255, 255, 255, 0.1));
  background: var(--bg-card, #1e1e2e);
  color: var(--text-color, #cdd6f4);
  cursor: pointer;
  transition: all 0.2s ease;
}

.annotator-msg-btn:hover {
  background: var(--bg-hover, rgba(255, 255, 255, 0.08));
  border-color: rgba(239, 68, 68, 0.4);
}

.annotator-msg-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  border-radius: 9999px;
  padding: 0 4px;
  text-align: center;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.6);
  animation: pulse-badge 2s infinite;
}

/* In-Editor Revision Alert Banner */
.annotator-revision-banner {
  margin-bottom: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: var(--text-color, #f59e0b);
}

.annotator-revision-banner-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 13px;
  color: #f59e0b;
  margin-bottom: 4px;
}

.annotator-revision-banner-text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-primary, #e2e8f0);
}
```

---

### Phase 4: Localization (`en.json` & `km.json`)

- `Frontend/src/locales/en.json`:
  ```json
  "annotator": {
    "reviewMessages": "Revision Feedback",
    "noRevisions": "No revisions requested! All caught up.",
    "revisionsCount": "{{count}} revision request(s) require your attention.",
    "fixImage": "Fix Image #{{id}}",
    "revisionFrom": "Reviewed by {{name}}",
    "revisionNotice": "Reviewer Revision Feedback"
  }
  ```

- `Frontend/src/locales/km.json`:
  ```json
  "annotator": {
    "reviewMessages": "សារកែសម្រួលឡើងវិញ",
    "noRevisions": "គ្មានការស្នើសុំកែប្រែទេ! ការងារទាំងអស់ត្រូវបានពិនិត្យត្រឹមត្រូវ។",
    "revisionsCount": "មានសំណើកែប្រែចំនួន {{count}} ដែលត្រូវការការយកចិត្តទុកដាក់។",
    "fixImage": "កែសម្រួលរូបភាព #{{id}}",
    "revisionFrom": "ពិនិត្យដោយ {{name}}",
    "revisionNotice": "មតិកែលម្អរបស់អ្នកពិនិត្យ"
  }
  ```

---

## 6. Verification & Test Plan

1. **Review Decision Rejection Flow:**
   - Log into Reviewer workspace (`/reviewer`).
   - Select an image and click **Request Revision** with note: `"Missing COENG SA on line 2"`.
   - Verify network request `POST /api/images/reviews/decision` returns 200.
2. **Real-time Delivery to Annotator:**
   - With Annotator workspace open in another window, verify:
     - Real-time toast arrives with the exact note text.
     - Topbar message badge between ThemeToggle and LanguageToggle increments by 1.
3. **Modal & Navigation:**
   - Click the message button.
   - Confirm modal lists Image #X, reviewer name, timestamp, and feedback.
   - Click "Fix Image #X".
   - Confirm modal closes and loads Image #X into canvas and editor with in-editor feedback banner.
4. **Resolution Verification:**
   - Correct the text and click **Save**.
   - Verify badge count decrements and item is cleared from the revision inbox.
