import dns from "node:dns";
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {}
dns.setDefaultResultOrder("ipv4first");

import express from "express";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import cors from "cors";
import imageRoutes from "./routes/imageRoutes.js";
import prisma from "./config/prisma.js";
import { startBackupScheduler } from "./utils/backupScheduler.js";
import { authRouter } from "./routes/authRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { verifyJwtAndActiveUser } from "./middleware/auth.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    "FATAL: JWT_SECRET must be set and at least 32 characters long."
  );
}

const app = express();
app.set("trust proxy", 1); // Accurate req.ip behind Render/Railway/Vercel proxies
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Strict CORS allowlist: configured FRONTEND_URL, optional CORS_ALLOWED_ORIGINS,
// optional project-specific Vercel preview prefix, and local dev origins.
const configuredFrontend = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.replace(/\/+$/, "")
  : null;

const extraOrigins = (process.env.CORS_ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const isProduction = process.env.NODE_ENV === "production";
const allowedOrigins = [
  configuredFrontend,
  ...extraOrigins,
  ...(!isProduction ? ["http://localhost:5173", "http://localhost:3000"] : []),
].filter(Boolean);

// Derive strict preview regex from VERCEL_PREVIEW_PREFIX (e.g. "ocr-capstone")
// or from FRONTEND_URL's subdomain prefix, never allowing arbitrary *.vercel.app sites.
const previewPrefix = (() => {
  if (process.env.VERCEL_PREVIEW_PREFIX) {
    return process.env.VERCEL_PREVIEW_PREFIX.trim();
  }
  if (configuredFrontend) {
    try {
      const host = new URL(configuredFrontend).hostname;
      if (host.endsWith(".vercel.app")) {
        return host.slice(0, -".vercel.app".length);
      }
    } catch {
      // ignore invalid URL
    }
  }
  return null;
})();

const escapedPrefix = previewPrefix
  ? previewPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  : null;
const vercelPreviewRegex = escapedPrefix
  ? new RegExp(`^https:\\/\\/${escapedPrefix}(?:-[a-z0-9-]+)?\\.vercel\\.app$`)
  : null;

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow non-browser requests (curl, server-to-server, etc.)
  const cleanOrigin = origin.replace(/\/+$/, "");
  if (allowedOrigins.includes(cleanOrigin)) return true;
  if (vercelPreviewRegex && vercelPreviewRegex.test(cleanOrigin)) return true;
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
};

// Initialize Socket.IO with CORS configured for Vite frontend
const io = new SocketIOServer(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  },
});

// Provide io instance to routes & controllers via req.app.get("io")
app.set("io", io);

// Authenticate every Socket.IO handshake using HttpOnly cookie (or auth.token)
io.use(async (socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers?.cookie || "";
    const tokenCookie = cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("token="));
    const cookieToken = tokenCookie
      ? decodeURIComponent(tokenCookie.slice("token=".length))
      : null;
    const token = cookieToken || socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Unauthorized"));
    }

    socket.user = await verifyJwtAndActiveUser(token);
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  const { userId, role } = socket.user || {};
  if (userId) socket.join(`user:${userId}`);
  if (role) socket.join(`role:${role}`);
  console.log(`[Socket.IO] Authenticated client connected: ${socket.id} (${role})`);

  socket.on("disconnect", () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

app.use(
  helmet({
    frameguard: { action: "deny" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cors(corsOptions));
app.use(cookieParser());
app.use("/api", apiLimiter);

// Simple health‑check endpoint for cron-job.org keep-alive
// Pass ?db=1 to also run a lightweight SELECT 1 query so Supabase stays awake
app.get("/api/ping", async (req, res) => {
  if (req.query.db === "1") {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({ pong: true, db: "awake" });
    } catch (err) {
      return res.status(503).json({ pong: true, db: "error", message: err.message });
    }
  }
  res.json({ pong: true });
});

// POST /api/auth/login
app.use("/api/auth", authRouter);

// Admin dashboard & management routes
app.use("/api/admin", adminRouter);

// Images
app.use("/api/images", imageRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error("[Express Error Handler]:", err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    message: err.message || "Internal Server Error",
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT} (with Socket.IO enabled)`);
  startBackupScheduler();
});

export default app;