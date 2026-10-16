import express from "express";
import { login } from "../controller/authController.js";

export const authRouter = express.Router();

authRouter.post("/login", login); // POST /api/auth/login

