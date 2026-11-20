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
import { authRouter } from "./routes/authRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import cookieParser from "cookie-parser";

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Support multiple origins: configured FRONTEND_URL (stripped of trailing slashes), localhost, and any *.vercel.app domain
const configuredFrontend = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.replace(/\/+$/, "")
  : null;

const allowedOrigins = [
  configuredFrontend,
  "http://localhost:5173",
  "http://localhost:3000",
].filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow requests with no origin (curl, server-to-server, etc.)
  const cleanOrigin = origin.replace(/\/+$/, "");
  return (
    allowedOrigins.includes(cleanOrigin) ||
    cleanOrigin.endsWith(".vercel.app")
  );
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

io.on("connection", (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

app.use(express.json());
app.use(cors(corsOptions));
app.use(cookieParser());

// Simple health‑check endpoint for cron-job.org keep-alive
app.get("/api/ping", (req, res) => {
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
});

export default app;