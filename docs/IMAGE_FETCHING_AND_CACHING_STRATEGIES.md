# Image Fetching & Caching Architecture: Cloudflare R2 & Free-Tier Optimization

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**Date:** October 20, 2026  
**Context:** 6 annotators actively reviewing and correcting OCR dataset over a 2-month period.  
**Storage Provider:** Cloudflare R2 (Free Tier: 10,000,000 Class B read requests / month).  
**Constraint:** The dataset is **confidential/sensitive**; unauthorized public access must be strictly prevented.

---

## 1. Executive Summary & Problem Context

Cloudflare R2 provides a generous free tier (10M read requests/month and $0 egress fees). For 6 annotators reviewing ~1,500 to 2,000 pages per day, the raw reading volume will naturally stay well within the limit (~100,000 to 200,000 unique reads over 2 months).

However, **how the web app fetches and displays images** directly impacts the total number of operations:
* If the web app re-downloads the same image every time an annotator switches between **"All"**, **"Unsaved"**, and **"Saved"** tabs, or inspects thumbnails, requests multiply rapidly.
* Because the dataset is **sensitive**, we must balance **cache efficiency** with **strict access control**.

---

## 2. Detailed Breakdown of Approaches

```mermaid
graph TD
    subgraph Current["Current Approach: Dynamic Presigned URLs"]
        C1[Annotator UI] -->|GET /api/images/assigned| C2[Backend]
        C2 -->|Generate Presigned URL with new timestamp| C3[Browser]
        C3 -->|GET with changing auth signature| C4[(Cloudflare R2)]
        note1[Cache Bypassed on every tab switch/reload]
    end

    subgraph AppB["Approach B: Backend Server Cache Proxy (Recommended)"]
        B1[Annotator UI] -->|GET /api/images/file/:id + JWT Cookie| B2[Backend Proxy]
        B2 -->|1. Check Local Server Disk| B3{In Server Cache?}
        B3 -->|Yes| B4[Serve from Server Disk - 0 R2 Calls]
        B3 -->|No| B5[Fetch 1x from R2 & save to disk]
    end

    subgraph AppC["Approach C: Frontend In-Memory Blob Cache"]
        M1[Annotator UI] -->|Check RAM Map| M2{In Browser RAM?}
        M2 -->|Yes| M3[Serve from RAM - 0 Network Calls]
        M2 -->|No| M4[Fetch 1x from R2 & keep in RAM]
    end
```

---

### Comparison Matrix

| Feature / Metric | Current Approach | Approach A (Public CDN Domain) | Approach B (Backend Disk Cache) | Approach C (Frontend RAM Cache) |
| :--- | :--- | :--- | :--- | :--- |
| **Data Privacy & Security** | 🔒 Private (1h presigned link) | ❌ **UNSAFE** (Publicly accessible) | 🔒 **100% Secure** (JWT Authenticated) | 🔒 **100% Secure** (JWT Authenticated) |
| **Unauthorized Access Risk** | Low (temporary signed URLs) | **High** (anyone with URL can download) | **Zero** (blocked with HTTP 401) | **Zero** (blocked with HTTP 401) |
| **R2 Class B Request Count** | **High** (re-fetches on filter/reload) | **Very Low** (Edge CDN caches) | **Absolute Minimum** (1 fetch per image ever) | **Low** (1 fetch per image per session) |
| **Server Hard Drive Usage** | 0 MB | 0 MB | ~1 GB (for 6,000 images) | 0 MB |
| **Annotator Local PC Files** | 0 files | 0 files | 0 files | 0 files (stored in RAM only) |
| **Tab-Switching Latency** | 300–800 ms network round-trip | Instant (Edge/Browser Cache) | Instant (Local Disk Stream) | **Instant 0 ms** (Memory Object URL) |
| **Implementation Effort** | Already implemented | Low (Cloudflare dashboard) | Low (~25 lines in Express) | Low (~20 lines in React) |

---

### Deep-Dive: Current Approach (Presigned S3 URLs)

#### How It Works:
1. User requests assigned images: `GET /api/images/assigned?page=1&limit=5`.
2. Backend queries PostgreSQL via Prisma for the 5 assigned images.
3. Backend runs `getSignedUrl(r2, command, { expiresIn: 3600 })` using AWS S3 SDK.
4. Frontend renders `<img src={item.imageUrl} />`.

#### Problems & Risks:
* **Cache Busting:** Presigned URLs contain cryptographic timestamp parameters (`X-Amz-Date=...`, `X-Amz-Signature=...`). Because this changes on every API call, the browser considers every request a new image and **bypasses the browser disk cache**.
* Switching tabs ("All" ➔ "Saved" ➔ "All") re-downloads images from R2 repeatedly.
* Both the sidebar thumbnail and main editor view re-download the full image.

---

### Deep-Dive: Approach A (Public Custom Domain / R2.dev)

#### How It Works:
Enable a public bucket or custom domain (e.g. `cdn.yourproject.com`). Images are served directly via static URLs: `https://cdn.yourproject.com/books/page_001.png`.

#### Why It Fails For This Project:
* **Security Failure:** Anyone on the internet who knows or guesses image paths can view and scrape your entire OCR dataset.
* To secure it on Cloudflare requires Cloudflare Workers + WAF rules + Edge Token Verification, which adds substantial complexity.
* **Verdict:** ❌ **Not recommended for confidential/sensitive datasets.**

---

### Deep-Dive: Approach B (Backend Server Cache Proxy)

#### How It Works:
The backend acts as an authenticated proxy and local cache.
1. The frontend requests: `GET /api/images/file/:id` (with credentials / `httpOnly` cookie).
2. The `authenticate` middleware verifies the user is a valid, active annotator.
3. The server checks a local directory (`Backend/cache/images/${id}.png`):
   * **If file exists:** Streams it directly from server disk with HTTP header `Cache-Control: private, max-age=86400`.
   * **If file does not exist:** Downloads it from Cloudflare R2 **once**, writes to disk, and streams to client.

#### Why It Excels:
* **Bulletproof Free Tier Protection:** If the dataset has 6,000 images, Cloudflare R2 will **only ever receive 6,000 Class B read requests total** across the entire 2-month period ($6,000 / 10,000,000 = 0.06\%$).
* **Cross-Annotator Sharing:** If Annotator 1 or Admin loads image #10, and later Annotator 2 opens image #10, it loads from server disk with 0 R2 calls.
* **Storage Footprint:** Optimized PNGs via Sharp are ~150–200 KB each. A 6,000-image dataset takes **less than 1.2 GB** on the backend server.

---

### Deep-Dive: Approach C (Frontend In-Memory Blob Cache)

#### How It Works:
When the React frontend fetches image data, it stores the binary as a `Blob` in JavaScript memory (RAM):
```javascript
const blob = await (await fetch(remoteUrl)).blob();
const blobUrl = URL.createObjectURL(blob);
imageCache.set(imageId, blobUrl);
```

#### Why It Excels:
* **Zero Disk Footprint:** No files are ever saved to the backend server or the annotator's computer.
* **High Security:** The data lives strictly in browser RAM for the active tab session. Closing the tab or clicking "Sign Out" immediately wipes the memory.
* **Instant UI:** Switching between "All", "Unsaved", and "Saved" tabs renders instantly at 60 FPS with 0 network calls.
* **R2 Reduction:** Each annotator fetches each assigned image only once per active session.

---

## 3. Recommended Hybrid Strategy for the Team

For maximum security and complete peace of mind regarding the Cloudflare free tier:

```
[ Frontend: Approach C (RAM Blob Cache) ]
                  │
                  ▼ (Instant tab switching, 0 network requests during session)
[ Backend: Approach B (Server Disk Proxy + JWT Auth) ]
                  │
                  ▼ (1 R2 fetch per image across all 6 annotators)
[ Cloudflare R2: Master Storage ]
```

1. **Deploy Approach B on the Backend:** Protects data behind JWT authentication; ensures each unique image is downloaded from Cloudflare R2 at most once.
2. **Deploy Approach C on the Frontend:** Gives annotators an instant, lag-free UI experience when switching tabs or reviewing corrected pages.

---

## 4. Implementation Status

✅ **Active & Implemented:**
- In-memory tab caching (`tabsCacheRef`) deployed in [`Frontend/src/pages/annotator/Annotator.jsx`](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/annotator/Annotator.jsx).
- Stable 12-hour Presigned URL caching with `ResponseCacheControl: "private, max-age=86400"` deployed in [`Backend/controller/imageController.js`](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/Backend/controller/imageController.js).
- Thumbnail lazy loading (`loading="lazy"`) added to the annotator sidebar.

Detailed architecture, code snippets, and verification steps are documented in:  
📄 [`docs/IN_MEMORY_CACHING_IMPLEMENTATION.md`](file:///d:/CADT/Year3/Capstone%20Project%201-2/OCR-for-LLM-Pre-Training-Capstone-Year-3/docs/IN_MEMORY_CACHING_IMPLEMENTATION.md)

