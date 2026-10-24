# OCR for LLM Pre-Training

> **Capstone Project (Group 12)** — CADT Faculty of Digital Engineering, Department of Computer Science

A collaborative platform and pipeline designed to digitize and annotate printed Khmer text archives to build high-quality ground-truth datasets for Khmer OCR and Large Language Model (LLM) pre-training.

---

## 📌 Project Overview

Due to the scarcity of high-quality digital Khmer text online, printed literature and archives remain inaccessible for modern AI models. This project bridges that gap in two capstone phases:

1. **Capstone I (Annotation Platform & Dataset Creation):**
   - Web-based annotation platform with role-based access (**Data Annotator** & **Advisor**).
   - Tools to review, edit, and verify OCR pre-filled text against document images.
   - Batch index assignment, progress tracking, and structured JSON dataset export.
   - Target: Curate and verify 6,000+ Khmer text image pairs.

2. **Capstone II (Model Fine-Tuning & Evaluation):**
   - Fine-tune Vision-Language Models (VLMs) on the verified Khmer dataset.
   - Benchmark against baselines using Character Error Rate (CER) and Word Error Rate (WER).
   - Open-source model weights, dataset release, and research publication.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS, Lucide React, Recharts, Socket.IO Client
- **Backend:** Node.js, Express, Prisma ORM, PostgreSQL, Socket.IO, AWS S3 SDK, Sharp
- **Database:** PostgreSQL

---

## 📁 Repository Structure

```text
.
├── Backend/          # Express API server & Prisma database configuration
│   ├── config/       # Database & service configurations
│   ├── controller/   # Route controllers (auth, annotation, export, etc.)
│   ├── middleware/   # Auth and validation middleware
│   ├── prisma/       # Prisma schema, migrations, and seed scripts
│   └── server.js     # Backend entry point
├── Frontend/         # React SPA (Vite + Tailwind CSS)
│   ├── src/          # UI components, pages, context, and routing
│   └── package.json
├── docs/             # Project documentation and specifications
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [PostgreSQL](https://www.postgresql.org/) database

### 1. Backend Setup

```bash
cd Backend

# Install dependencies
npm install

# Configure environment variables
# Copy or create .env and set your DATABASE_URL, JWT_SECRET, etc.

# Run Prisma migrations & generate client
npm run db:generate
npm run db:push

# Start the development server
npm start
```

The backend server runs on `http://localhost:5000` (or your configured port).

### 2. Frontend Setup

```bash
cd Frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

Open `http://localhost:5173` in your browser.

---



**Institution:** Cambodia Academy of Digital Technology (CADT) — Institute of Digital Technology (IDT)
