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

// Initialize Socket.IO with CORS configured for Vite frontend
const io = new SocketIOServer(server, {
  cors: {
    origin: "http://localhost:5173",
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

// Simple health‑check endpoint
app.get('/api/ping', (req, res) => {
  res.json({ pong: true });
});
app.use(express.json());
app.use(
  cors({
    origin: "http://localhost:5173", // your Vite frontend address
    credentials: true,               // allows cookies to be sent and received
  })
);
app.use(cookieParser());

// POST /api/auth/login
app.use("/api/auth", authRouter);

// Admin dashboard & management routes
app.use("/api/admin", adminRouter);

// Images
app.use("/api/images", imageRoutes);

server.listen(PORT, () => {
  console.log("Server running on port 3000 (with Socket.IO enabled)");
});
// Nodemon reload trigger