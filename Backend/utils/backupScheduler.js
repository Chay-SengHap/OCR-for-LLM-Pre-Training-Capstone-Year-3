import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prisma from "../config/prisma.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "..");
const BACKUP_SCRIPT = path.resolve(BACKEND_ROOT, "scripts/dbBackup.js");

const CHECK_INTERVAL_MS = 20 * 1000; // Check every 20s so minute :45 is never skipped by timer drift
const KEEPALIVE_INTERVAL_MS = 6 * 60 * 60 * 1000; // Ping Supabase every 6 hours

/**
 * Returns current date/time parts in Asia/Phnom_Penh (ICT, UTC+7).
 */
function getIctParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: Number(parts.hour === "24" ? "0" : parts.hour),
    minute: Number(parts.minute),
    weekday: parts.weekday, // "Sun", "Mon", ...
  };
}

/**
 * Determines backup mode matching the original ICT schedule:
 * - Sunday 02:45 AM ICT -> full
 * - Mon-Sat 02:45 AM ICT -> differential
 * - All other hours at :45 -> incremental
 */
function resolveBackupMode(ict) {
  if (ict.hour === 2 && ict.weekday === "Sun") return "full";
  if (ict.hour === 2) return "differential";
  return "incremental";
}

function runBackupProcess(mode) {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [BACKUP_SCRIPT, `--mode=${mode}`, "--prune"],
      {
        cwd: BACKEND_ROOT,
        env: process.env,
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString().trim();
      if (text) console.log(`[BackupScheduler:${mode}] ${text}`);
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString().trim();
      if (text) console.error(`[BackupScheduler:${mode}] ${text}`);
    });

    child.on("close", (code) => {
      if (code !== 0) {
        console.error(`[BackupScheduler] Backup exited with code ${code}`);
      }
      resolve(code);
    });

    child.on("error", (err) => {
      console.error("[BackupScheduler] Failed to spawn backup process:", err.message);
      resolve(1);
    });
  });
}

async function pingSupabase() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("[KeepAlive] Supabase PostgreSQL ping OK");
  } catch (err) {
    console.warn("[KeepAlive] Supabase ping failed:", err.message);
  }
}

/**
 * Starts the in-process DB backup scheduler and Supabase keep-alive timer.
 * Controlled via env vars:
 * - ENABLE_DB_BACKUP_CRON=true  -> runs hourly :45 backups to R2 (+ prune)
 * - ENABLE_DB_KEEPALIVE=true    -> pings Supabase every 6h (auto-enabled if backup cron is on)
 */
export function startBackupScheduler() {
  const enableBackup = process.env.ENABLE_DB_BACKUP_CRON === "true";
  const enableKeepAlive =
    process.env.ENABLE_DB_KEEPALIVE === "true" || enableBackup;

  if (!enableBackup && !enableKeepAlive) {
    return;
  }

  if (enableKeepAlive) {
    pingSupabase();
    const keepAliveTimer = setInterval(pingSupabase, KEEPALIVE_INTERVAL_MS);
    keepAliveTimer.unref?.();
    console.log("[KeepAlive] Supabase keep-alive enabled (every 6h).");
  }

  if (enableBackup) {
    let lastRunSlot = null;
    let isRunning = false;

    const tick = async () => {
      if (isRunning) return;
      const ict = getIctParts();
      if (ict.minute < 45 || ict.minute > 47) return;

      const slotKey = `${ict.year}-${ict.month}-${ict.day}-${String(ict.hour).padStart(2, "0")}`;
      if (lastRunSlot === slotKey) return;

      lastRunSlot = slotKey;
      isRunning = true;
      const mode = resolveBackupMode(ict);

      try {
        await runBackupProcess(mode);
      } finally {
        isRunning = false;
      }
    };

    const backupTimer = setInterval(tick, CHECK_INTERVAL_MS);
    backupTimer.unref?.();
    console.log(
      "[BackupScheduler] In-backend DB backup cron enabled (ICT :45 schedule, R2 + prune)."
    );
  }
}
