# Post-Mortem & Resolution Guide: Annotator Workspace Errors

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3 - Group 12)  
**Date:** October 25, 2026  
**Status:** Resolved & Verified  
**Target Areas:**
- Frontend: `Frontend/src/pages/annotator/Annotator.jsx`
- Backend / Database: `Backend/prisma/schema.prisma` & Generated Prisma Client

---

## 1. Executive Summary

During the implementation of **Full Multi-Language Localization** and **Image Search by Assigned Index (#11)** in the Annotator workspace, two distinct errors emerged:

1. **Frontend Crash (`ReferenceError: useMemo is not defined`):**
   The Annotator UI broke with a blank white screen / crash upon rendering due to an undeclared React hook.
2. **Backend 500 Error (`Could not load assigned images from database`):**
   The API endpoint `GET /api/images/assigned` crashed with HTTP 500 because the database contained annotation statuses (`NEEDS_REVISION`, `SUBMITTED`, `APPROVED`) that were omitted from `schema.prisma`.

Both issues have been analyzed, patched, and verified with live test requests returning HTTP 200 and zero frontend build errors.

---

## 2. Issue 1: Frontend Runtime Crash (`useMemo is not defined`)

### Symptoms & User Experience
* When navigating to `/annotator`, the workspace failed to load, displaying a blank screen or unhandled exception in the browser developer console:
  ```
  Uncaught ReferenceError: useMemo is not defined
      at Annotator (Annotator.jsx:288)
  ```

### Root Cause Analysis
During the implementation of the index partition boundary warning banner, `useMemo` was introduced to calculate whether a user's searched index fell outside their assigned segments:

```javascript
// Annotator.jsx line 288
const isOutOfRange = useMemo(() => {
    if (searchedIndex === null || assignmentsData.length === 0) return false;
    return !assignmentsData.some((a) => searchedIndex >= a.startIndex && searchedIndex <= a.endIndex);
}, [searchedIndex, assignmentsData]);
```

However, Line 1 of `Annotator.jsx` had imported only:
```javascript
import { useState, useEffect, useRef, useCallback } from 'react';
```
Because `useMemo` was not included in the destructured React import, the JavaScript engine threw a `ReferenceError` the moment the component rendered.

### Solution & Code Diff
Added `useMemo` to the React import list on Line 1 of [Frontend/src/pages/annotator/Annotator.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx#L1):

```diff
--- a/Frontend/src/pages/annotator/Annotator.jsx
+++ b/Frontend/src/pages/annotator/Annotator.jsx
@@ -1,4 +1,4 @@
-import { useState, useEffect, useRef, useCallback } from 'react';
+import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { useTranslation } from 'react-i18next';
 import toast from 'react-hot-toast';
```

---

## 3. Issue 2: Backend 500 Error (`Value 'NEEDS_REVISION' not found in enum 'AnnotationStatus'`)

### Symptoms & User Experience
* The annotator page displayed an error toast:
  > *"Could not load assigned images from database."* or *"Failed to fetch assigned images."*
* The left sidebar remained empty with no assigned images loaded.
* Network tab showed: `GET /api/images/assigned 500 (Internal Server Error)`.

### Root Cause Analysis
Backend controller `Backend/controller/imageController.js` fetches assigned images alongside their current annotation status:

```javascript
prisma.image.findMany({
  where: whereCondition,
  include: { annotation: true },
  ...
})
```

A direct database inspection into PostgreSQL / Supabase revealed that the PostgreSQL `AnnotationStatus` enum contains 7 labels:
```sql
SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'AnnotationStatus';
-- Result: PENDING, IN_PROGRESS, COMPLETED, REJECTED, SUBMITTED, APPROVED, NEEDS_REVISION
```
Furthermore, the database contained actual records with those statuses:
* `PENDING`: 72 records
* `COMPLETED`: 20 records
* `SUBMITTED`: 4 records
* `APPROVED`: 2 records
* `NEEDS_REVISION`: 2 records

However, `Backend/prisma/schema.prisma` only declared 4 values:
```prisma
enum AnnotationStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
  REJECTED
}
```

When Prisma executed `findMany` and encountered any annotation with status `'NEEDS_REVISION'`, the client crashed with:
```
PrismaClientKnownRequestError: 
Invalid `prisma.image.findMany()` invocation:
Value 'NEEDS_REVISION' not found in enum 'AnnotationStatus'
  code: 'P2023',
  meta: { modelName: 'Image' },
  clientVersion: '7.10.0'
```
Because this unhandled error was caught in `imageController.js`, it responded with HTTP `500` and `{ message: "Failed to fetch assigned images." }`.

### Solution & Code Diff
1. **Updated Prisma Enum Definition in [Backend/prisma/schema.prisma](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma#L26-L34):**

```diff
--- a/Backend/prisma/schema.prisma
+++ b/Backend/prisma/schema.prisma
@@ -26,6 +26,9 @@ enum AnnotationStatus {
   PENDING
   IN_PROGRESS
   COMPLETED
   REJECTED
+  SUBMITTED
+  APPROVED
+  NEEDS_REVISION
 }
```

2. **Regenerated Prisma Client:**
   Executed in terminal:
   ```bash
   npx prisma generate
   ```
   *Generated Prisma Client (v7.10.0) in 82ms.*

3. **Reloaded Backend Server:**
   Triggered nodemon to reload `Backend/server.js` to mount the updated Prisma Client into memory.

---

## 4. Verification Evidence & Test Results

### 1. Backend Endpoint Health (`GET /api/images/assigned`)
```bash
# General fetch test:
HTTP Status: 200 OK
Items count: 10 images returned
Assignments: 6 active range partitions
Stats: { total: 60, completed: 20, unsaved: 40 }
```

### 2. Smart Index Search Verification (`GET /api/images/assigned?search=%2311`)
```bash
# Query: "#11"
HTTP Status: 200 OK
Items count: 1 image returned
Matched Image ID: 11
searchMeta: { searchedIndex: 11, isIndexSearch: true }
```

### 3. Frontend Production Build Verification
```bash
npm run build
✓ 2630 modules transformed.
dist/index.html                   0.86 kB
dist/assets/index-B-KHCxpO.css   37.36 kB
dist/assets/index-D7EVM7xO.js   917.91 kB
✓ built in 459ms
```

---

## 5. Summary of Modified Files

| File | Type | Purpose of Change |
| :--- | :--- | :--- |
| [Frontend/src/pages/annotator/Annotator.jsx](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx) | React | Added missing `useMemo` import to prevent runtime crash. |
| [Backend/prisma/schema.prisma](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/prisma/schema.prisma) | Prisma | Added `SUBMITTED`, `APPROVED`, `NEEDS_REVISION` to match database enum. |
| `node_modules/@prisma/client` | Generated | Rebuilt via `npx prisma generate` to recognize all 7 database statuses. |
| [Backend/server.js](file:///home/senghab/Capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/server.js) | Node.js | Reloaded process to apply updated Prisma client into memory. |
