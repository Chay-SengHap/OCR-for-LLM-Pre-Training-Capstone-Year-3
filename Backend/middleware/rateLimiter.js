import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import jwt from "jsonwebtoken";

/**
 * Extracts authenticated userId from cookie/header if valid so users sharing
 * the same campus/office Wi-Fi IP each receive their own rate-limit bucket.
 * Falls back to normalized client IP for unauthenticated requests.
 */
function userOrIpKey(req) {
  let token = req.cookies?.token;
  if (!token && req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (token && process.env.JWT_SECRET) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded?.userId) {
        return `user:${decoded.userId}`;
      }
    } catch {
      // Invalid/expired token falls back to IP key
    }
  }

  return ipKeyGenerator(req.ip || "");
}

/**
 * Strict brute-force limiter for POST /api/auth/login:
 * Max 10 attempts per 15 minutes per IP.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many login attempts. Please try again in 15 minutes.",
  },
});

/**
 * General API limiter across /api/*:
 * Max 120 requests per minute per authenticated user (or per IP if unauthenticated).
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  // Exclude keep-alive ping and SSE progress stream
  skip: (req) =>
    req.path === "/ping" || req.path.startsWith("/admin/upload-dataset/progress/"),
  message: {
    message: "Too many requests. Please slow down and try again shortly.",
  },
});
