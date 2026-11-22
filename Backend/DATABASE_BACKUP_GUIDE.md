# Database Backup & Restore Guide

Automated, encrypted PostgreSQL (Supabase) backup and restore system storing snapshots in **Cloudflare R2** (`db-backups/`) and locally (`Backend/backups/`).

---

## 1. How It Works

### Backup Modes
| Mode | What It Backs Up | Schedule (Cambodia Time / UTC+7) |
|---|---|---|
| **Full** | All 6 tables (`users`, `assignments`, `review_assignments`, `images`, `annotations`, `annotation_history`) | Every **Sunday at 02:00 AM** |
| **Differential** | Only rows created/modified since the **last Full** backup | **Mon–Sat at 02:00 AM** |
| **Incremental** | Only rows created/modified since the **last backup** *(skipped if 0 changes)* | **Every hour** (all other hours) |

### Security & Storage
- **Compression + Encryption:** Data is compressed with `gzip` and encrypted with **AES-256-GCM** (authenticated encryption with tamper detection) before leaving memory, saved as `*.json.gz.enc`.
- **Separate R2 Folder:** Backups are uploaded to `db-backups/` in your R2 bucket — completely separate from your `images/` folder.
- **Git Protection:** `.gitignore` blocks `backups/`, `*.enc`, `*.sql`, `*.sql.gz`, and `*.dump` so backups can never be committed.
- **Retention (`--prune`):** Automatically keeps the last **4 Full** backups, **14 Differential** backups, and **72 Incremental** backups.

---

## 2. Installation & Setup

### Step 1: Install Dependencies
All required packages (`@aws-sdk/client-s3`, `@prisma/client`, `pg`, `dotenv`) are already in `Backend/package.json`. If setting up on a fresh machine:

```bash
cd Backend
npm install
npx prisma generate
```

### Step 2: Generate an Encryption Key
Run this command once and **save the output key in a safe place** (e.g., password manager).  
> **Important:** If you lose this key, encrypted backups cannot be decrypted.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3: Configure Local Environment (`Backend/.env`)
Add `BACKUP_ENCRYPTION_KEY` alongside your existing database and R2 variables in `Backend/.env`:

```env
DATABASE_URL="postgresql://..."
R2_ACCOUNT_ID="your-cloudflare-account-id"
R2_ACCESS_KEY_ID="your-r2-access-key-id"
R2_SECRET_ACCESS_KEY="your-r2-secret-access-key"
R2_BUCKET_NAME="your-r2-bucket-name"
BACKUP_ENCRYPTION_KEY="paste-your-64-char-hex-key-here"
```

### Step 4: Configure GitHub Actions Secrets (for Automated Backups)
In your GitHub repository, go to **Settings → Secrets and variables → Actions → New repository secret** and add these 6 secrets:

- `DATABASE_URL`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`
- `BACKUP_ENCRYPTION_KEY` *(the exact same key from Step 2)*

### Step 5: Push Workflow & Scripts to GitHub
Push `.github/workflows/db-backup.yml` and `Backend/scripts/` to your repository's **default branch** (e.g., `main`). GitHub Actions only runs scheduled `cron` jobs from the default branch.

To test immediately on GitHub:
1. Open the **Actions** tab → **Encrypted Database Backup**.
2. Click **Run workflow** → choose `full` → **Run workflow**.

---

## 3. Manual Backup Commands

Run inside `Backend/`:

```bash
# Full encrypted backup (saves to Backend/backups/ + uploads to R2 db-backups/)
npm run db:backup:full

# Differential backup (changes since last Full)
npm run db:backup

# Incremental backup (changes since last backup; skips if 0 changes)
npm run db:backup:inc

# Save locally ONLY without uploading to Cloudflare R2
npm run db:backup -- --local-only
```

---

## 4. Restore Commands

Run inside `Backend/`:

### List Available Backups
```bash
npm run db:restore -- --list
```

### Restore Latest State (Recommended)
Automatically resolves and applies the shortest chain (`Last Full` → `Latest Differential` → `Subsequent Incrementals`), decrypts, upserts all records in dependency order, and resets the `images` ID sequence:

```bash
npm run db:restore -- --latest
```
Type `RESTORE` when prompted (or pass `--yes` to skip the prompt):
```bash
npm run db:restore -- --latest --yes
```

### Restore a Specific Backup File
```bash
npm run db:restore -- --file=full_2026-11-22T13-45-49-442Z.json.gz.enc --yes
```

### Restore from Local Disk Only (Offline)
```bash
npm run db:restore -- --latest --local-only --yes
```

---

## 5. Free Tier Usage (Cloudflare R2 & GitHub Actions)

- **Cloudflare R2:** Each backup that uploads changes uses **2 Class A write operations** (`*.json.gz.enc` + `manifest.json`). Even with 720 hourly runs/month, that is at most ~1,440 writes/month (**0.14%** of R2's 1,000,000 free monthly writes). Hourly runs with 0 changes use **0 writes**.
- **GitHub Actions:** ~720 runs/month (~1 min each) stays well within the **2,000 free minutes/month** for private repos (and is unlimited for public repos).

---

## 6. Files Reference

- `.github/workflows/db-backup.yml` — Hourly/daily/weekly GitHub Actions schedule
- `Backend/scripts/backupCrypto.js` — `gzip` + AES-256-GCM encryption & decryption
- `Backend/scripts/dbBackup.js` — Export, encrypt, upload, manifest update, and pruning
- `Backend/scripts/dbRestore.js` — Chain resolver, decrypt, upsert restore, and sequence reset
- `Backend/package.json` — `db:backup`, `db:backup:full`, `db:backup:inc`, `db:restore` scripts
