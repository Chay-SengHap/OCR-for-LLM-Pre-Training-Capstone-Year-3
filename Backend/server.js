import express from "express";
import cors from "cors";    
import imageRoutes from "./routes/imageRoutes.js";
import { authRouter } from "./routes/authRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import cookieParser from "cookie-parser";

const app = express();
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



app.listen(3000, () => {
  console.log("Server running on port 3000");
});