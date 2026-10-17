# Project Folder Structure & Architecture Documentation

## Overview
This repository is an **OCR Annotation & Pre-Training Platform** for Khmer language documents. It consists of a decoupled **React (Vite) Frontend** and a **Node.js (Express) + Prisma + Cloudflare R2 Backend**.

---

## High-Level Repository Tree

```text
OCR-for-LLM-Pre-Training-Capstone-Year-3/
├── Backend/                 # Express REST API, Prisma ORM & Cloudflare R2 integration
├── Frontend/                # React (Vite) Single Page Application for Annotators & Admins
├── docs/                    # Architecture and developer documentation
├── .gitignore               # Ignores secrets (.env), node_modules, and raw datasets
└── README.md                # Project overview and run instructions
```

---

## 1. Backend (`/Backend`)

The Backend is built with **Node.js**, **Express**, **Prisma ORM (PostgreSQL / Supabase)**, and **Cloudflare R2 (S3-compatible object storage)**.

```text
Backend/
├── config/
│   ├── prisma.js            # Initializes and exports PrismaClient connected to Supabase PostgreSQL
│   └── r2.js                # Initializes AWS S3Client configured for Cloudflare R2 bucket storage
│
├── controller/
│   ├── authController.js    # Handles user authentication: login, logout, password verification (bcrypt)
│   └── adminController.js   # Handles admin queries: users, assignments, annotation progress stats
│
├── middleware/
│   └── auth.js              # Verifies JWT auth cookies and enforces role checks (ADMIN, ANNOTATOR)
│
├── routes/
│   ├── authRoutes.js        # Mounts /api/auth endpoints (login, logout, me)
│   ├── adminRoutes.js       # Mounts /api/admin endpoints (dashboard stats, user assignments)
│   └── imageRoutes.js       # Mounts /api/images endpoints (generates Cloudflare R2 presigned URLs)
│
├── prisma/
│   ├── schema.prisma        # Complete database schema (User, Assignment, Image, Annotation)
│   ├── seed.js              # Seed script creating default Admin and Annotator accounts
│   ├── prisma.config.ts     # Prisma CLI configuration
│   └── migrations/          # Version-controlled SQL migration history
│
├── scripts/
│   ├── import_dataset.js    # Bulk worker: uploads images to R2 and inserts rows + pending annotations into DB
│   ├── migrate.js           # One-off database migration utility
│   ├── test_db.js           # Standalone script to test Supabase PostgreSQL connectivity
│   └── test_r2_upload.js    # Standalone script to test Cloudflare R2 image upload and presigned URLs
│
├── test/
│   ├── test.html            # Simple browser client to test viewing R2 presigned image streams
│   └── Test 100 dataset/    # Local raw test data (images + JSONL) excluded from git
│
├── images/
│   └── sample.png           # Local sample image for test uploads
│
├── server.js                # Express app entrypoint (CORS, cookieParser, route mounting, port 3000)
├── .env                     # Private environment variables (database connection string, R2 keys, JWT secrets)
└── package.json             # Backend dependencies and scripts
```

### Key Responsibilities in Backend:
* **`config/`**: Sets up SDKs once and exports reusable clients (`prisma`, `r2`).
* **`routes/`**: Pure route declarations (maps HTTP verbs and URLs to controller functions).
* **`controller/`**: Extracts parameters from HTTP requests (`req.body`, `req.params`), executes database/R2 actions, and responds with HTTP status codes and JSON.
* **`middleware/`**: Intercepts requests before reaching controllers to ensure valid JWT authentication cookies and authorization roles.
* **`scripts/`**: Keeps maintenance, testing, and data-population CLI tools isolated without cluttering application logic.

---

## 2. Frontend (`/Frontend`)

The Frontend is a high-performance **React Single Page Application (SPA)** powered by **Vite** and styled using **Vanilla CSS design tokens** and **Tailwind CSS utilities**.

```text
Frontend/
├── public/                  # Static public assets served directly by Vite
│   └── images/              # Local preview fallbacks
│
├── src/
│   ├── api.js               # Centralized API fetch/axios helper configured with credentials: true
│   │
│   ├── components/
│   │   └── ThemeToggle.jsx  # Dark/Light mode theme switcher button
│   │
│   ├── context/
│   │   └── ThemeContext.jsx # React Context managing global dark/light theme state & local storage
│   │
│   ├── pages/
│   │   ├── admin/           # Admin Dashboard: monitors annotator progress and creates range assignments
│   │   ├── annotator/       # Annotator Review Workspace (image viewer, zoom, text transcription editor)
│   │   └── login/           # Modern authentication screen (login form with dark/light theme support)
│   │
│   ├── App.jsx              # Root application component and view switcher
│   ├── main.jsx             # React entrypoint (DOM mounting with StrictMode)
│   └── index.css            # Global CSS design tokens, light/dark themes, and font definitions
│
├── index.html               # Main HTML host template
├── vite.config.js           # Vite build and dev server configuration
└── package.json             # Frontend dependencies and dev scripts
```

### Key Responsibilities in Frontend:
* **`pages/annotator/`**: Split-panel workspace where annotators view Khmer document scans, zoom/pan images, edit OCR transcriptions, and save corrections with `Ctrl + S`.
* **`pages/admin/`**: Dashboard allowing administrators to assign image index ranges (`startIndex` to `endIndex`) to specific annotators.
* **`context/`**: Supplies global theme state across all views without prop drilling.

---

## 3. Data & Communication Flow

```mermaid
sequenceDiagram
    autonumber
    actor Annotator as Annotator (Frontend)
    participant Backend as Express API (Backend)
    participant DB as PostgreSQL (Supabase)
    participant R2 as Cloudflare R2 (Storage)

    Annotator->>Backend: GET /api/images/:id
    Backend->>DB: Query Image record (id, path, content)
    DB-->>Backend: Return image record
    Backend->>R2: Generate Presigned URL for image.path
    R2-->>Backend: Return secure temporary URL
    Backend-->>Annotator: Send { imageUrl, content }
    Annotator->>R2: Browser loads image directly via Presigned URL
    Annotator->>Backend: POST /api/correct (correctedContent)
    Backend->>DB: Update Annotation (status: COMPLETED, correctedContent)
```

---

## 4. Best Practice Rules Maintained
1. **Separation of Concerns:** Business logic in controllers, configuration in `config/`, entrypoint in `server.js`.
2. **Private Assets Kept Out of Git:** Heavy binary scans and `.env` files are excluded in `.gitignore` to prevent repository bloat.
3. **Isolated Scripts:** Standalone maintenance tools live in `scripts/` instead of polluting the root folder.
