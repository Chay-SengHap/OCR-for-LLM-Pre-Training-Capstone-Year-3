import express from "express";
import { login, logout, getMe } from "../controller/authController.js";
import { authenticate } from "../middleware/auth.js";
import { loginLimiter } from "../middleware/rateLimiter.js";

export const authRouter = express.Router();

authRouter.post("/login", loginLimiter, login); // POST /api/auth/login
authRouter.post("/logout", logout);              // POST /api/auth/logout
authRouter.get("/me", authenticate, getMe);      // GET /api/auth/me (User session endpoint)

