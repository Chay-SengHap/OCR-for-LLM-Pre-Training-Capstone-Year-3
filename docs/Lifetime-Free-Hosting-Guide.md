# Lifetime Free Hosting & Deployment Guide ($0.00 / Month)

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**File:** `docs/Lifetime-Free-Hosting-Guide.md`  
**Date:** 2026-10-24  
**Target Budget:** **$0.00 / Month for Lifetime**  
**Audience:** Project Lead, Evaluators, and DevOps  

---

## 1. Executive Summary

This document provides a complete blueprint for hosting the Khmer OCR Annotation platform **100% free forever** without incurring server, database, or bandwidth fees.

By dividing the application into specialized cloud tiers—each operating well within its permanent free quota—the entire system runs indefinitely at **$0.00/month**.

---

## 2. System Architecture & Topology

```mermaid
graph TD
    User([Annotator Browser]) -->|1. Static UI 0ms| CF[Cloudflare Pages<br/><b>Frontend React</b><br/><i>Unlimited Bandwidth Free</i>]
    User -->|2. REST API & WebSockets| Render[Render Web Service<br/><b>Express + Socket.IO</b><br/><i>750 Free Hours / Month</i>]
    Render -->|3. SQL Queries| Supabase[(Supabase<br/><b>PostgreSQL Database</b><br/><i>500MB Free Forever</i>)]
    User -->|4. High-Res Image Downloads| R2[(Cloudflare R2<br/><b>Object Storage</b><br/><i>$0 Egress + 10M Reads Free</i>)]
    Cron[Cron-job.org<br/><b>Automated Pinger</b><br/><i>Every 10 min</i>] -.->|5. Keeps Render & Supabase Awake| Render
```

---

## 3. Platform Breakdown & Permanent Free Quotas

| Component | Provider | Permanent Free Allowance | Why It Was Chosen |
| :--- | :--- | :--- | :--- |
| **Frontend** | **Cloudflare Pages** | **Unlimited bandwidth** & unlimited requests | The only major cloud host with **no bandwidth cap** on the free tier. Deploys directly from GitHub. |
| **Backend** | **Render** | **750 hours/month** (512MB RAM) | Natively supports persistent **Node.js + Socket.IO WebSockets** (unlike serverless functions). |
| **Database** | **Supabase** | **500 MB storage** + 2 free projects | Plenty of capacity for >50,000 document records; includes built-in connection pooler on port 6543. |
| **Image Storage** | **Cloudflare R2** | **10 GB storage** + **10,000,000 reads/mo** | **$0.00 egress fees** forever. Image downloads bypass your backend and fly directly to annotators. |
| **Keep-Alive Bot** | **Cron-job.org** | **Unlimited execution runs** | Sends a ping every 10 minutes to prevent server sleep and database pausing. |

---

## 4. The 2-in-1 "Keep-Alive" Strategy (Render + Supabase)

### The Inactivity Challenge:
* **Render Free Tier:** Puts the web service to sleep if no HTTP request is received for **15 minutes**.
* **Supabase Free Tier:** Automatically pauses the PostgreSQL database if it receives zero queries for **7 continuous days**.

### The Solution:
A single automated health ping every 10 minutes to an endpoint (e.g. `/api/health`) that runs a tiny `SELECT 1` query solves both problems at once:

```mermaid
sequenceDiagram
    autonumber
    participant Bot as Cron-job.org (Free Pinger)
    participant BE as Render (Backend)
    participant DB as Supabase (PostgreSQL)

    loop Every 10 Minutes
        Bot->>BE: GET /api/health
        Note over BE: Render stays awake!<br/>(Never reaches 15-minute idle limit)
        BE->>DB: prisma.$queryRaw`SELECT 1`
        Note over DB: Supabase stays active!<br/>(Resets 7-day inactivity pause counter)
        BE-->>Bot: 200 OK
    end
```

### Mathematical Proof of Render Free Hours:
* Render provides **750 free hours** per month.
* The longest month (31 days) has:  
  $$31 \text{ days} \times 24 \text{ hours} = \mathbf{744 \text{ hours}}$$
* Since **$744 < 750$**, a single free service kept awake 24/7 all month long **never exhausts its free quota**.

---

## 5. Step-by-Step Deployment Roadmap

### Step 1: Storage Setup (Cloudflare R2)
1. In Cloudflare Dashboard $\rightarrow$ **R2** $\rightarrow$ Create a bucket named `khmer-ocr-dataset`.
2. Under **Settings** $\rightarrow$ **CORS Policy**, add:
   ```json
   [
     {
       "AllowedOrigins": ["https://your-frontend.pages.dev", "http://localhost:5173"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```
3. Under **Manage R2 API Tokens**, generate an Access Key with **Object Read & Write** permissions.

---

### Step 2: Database Setup (Supabase)
1. Create a free project on [Supabase](https://supabase.com).
2. Go to **Project Settings** $\rightarrow$ **Database** $\rightarrow$ **Connection String**.
3. Note two connection strings:
   * **Connection Pooling (`DATABASE_URL`):** Uses port `6543` with `?pgbouncer=true`.
   * **Direct Connection (`DIRECT_URL`):** Uses port `5432` for running migrations and `prisma db push`.

---

### Step 3: Backend Deployment (Render)
1. Go to [Render](https://render.com) $\rightarrow$ **New Web Service** $\rightarrow$ Connect your GitHub repo.
2. Configure settings:
   * **Root Directory:** `Backend`
   * **Environment:** `Node`
   * **Build Command:** `npm install && npx prisma generate`
   * **Start Command:** `npm start`
   * **Instance Type:** `Free`
3. Add Environment Variables (see Section 6).

---

### Step 4: Frontend Deployment (Cloudflare Pages)
1. In Cloudflare Dashboard $\rightarrow$ **Workers & Pages** $\rightarrow$ **Create Application** $\rightarrow$ **Pages** $\rightarrow$ Connect GitHub.
2. Configure build settings:
   * **Root Directory:** `Frontend`
   * **Framework Preset:** `Vite`
   * **Build Command:** `npm run build`
   * **Build Output Directory:** `dist`
3. Add Environment Variable:
   * `VITE_API_URL`: `https://your-backend.onrender.com/api`

---

### Step 5: Keep-Alive Automation (Cron-job.org)
1. Register for free on [Cron-job.org](https://cron-job.org).
2. Create a new cron job:
   * **Title:** `OCR Keep-Alive`
   * **URL:** `https://your-backend.onrender.com/api/health`
   * **Execution Schedule:** Every `10` minutes.
   * **Failure Notifications:** Enabled (alerts you if the service is ever down).

---

## 6. Environment Variables Checklist

### Backend Environment Variables (`Render`)
```env
NODE_ENV=production
PORT=3000
CLIENT_ORIGIN=https://your-frontend.pages.dev

# Database (Supabase)
DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres

# Authentication
JWT_SECRET=your_super_secret_production_key_here
JWT_EXPIRES_IN=7d

# Cloudflare R2
R2_ACCESS_KEY_ID=your_cloudflare_r2_access_key
R2_SECRET_ACCESS_KEY=your_cloudflare_r2_secret_key
R2_ENDPOINT=https://[accountId].r2.cloudflarestorage.com
R2_BUCKET_NAME=khmer-ocr-dataset
```

### Frontend Environment Variables (`Cloudflare Pages`)
```env
VITE_API_URL=https://your-backend.onrender.com/api
```

---

## 7. Production Verification Checklist

- [ ] **Frontend CDN:** Open `https://your-frontend.pages.dev` and confirm the landing/login page loads in $<100\text{ms}$.
- [ ] **WebSocket Handshake:** Verify admin dashboard live counters receive real-time Socket.IO events over WSS (`wss://your-backend.onrender.com`).
- [ ] **R2 Presigned URLs:** Confirm images stream cleanly without CORS errors.
- [ ] **Cookie Transmission:** Verify `token` cookie transmits with `SameSite: Lax` and `Secure: true`.
- [ ] **Keep-Alive Check:** Check Cron-job.org logs to confirm 200 OK responses every 10 minutes.
