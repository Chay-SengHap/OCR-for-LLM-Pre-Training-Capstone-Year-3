import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";

// Short-lived in-memory cache (30s) to avoid hitting DB on every single request
// while still enforcing account deactivation quickly (and immediately via invalidation).
const ACTIVE_CACHE_TTL_MS = 30 * 1000;
const activeUserCache = new Map();

export function invalidateUserAuthCache(userId) {
  if (userId) activeUserCache.delete(userId);
}

export async function verifyJwtAndActiveUser(token) {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  if (!decoded?.userId) {
    throw new Error("Invalid token payload");
  }

  const cached = activeUserCache.get(decoded.userId);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.isActive) {
      throw new Error("Account deactivated");
    }
    return { userId: decoded.userId, role: cached.role };
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { isActive: true, role: true },
  });

  // Cap cache size to prevent unbounded memory growth
  if (activeUserCache.size > 2000) {
    activeUserCache.clear();
  }
  activeUserCache.set(decoded.userId, {
    isActive: Boolean(user?.isActive),
    role: user?.role || decoded.role,
    expiresAt: Date.now() + ACTIVE_CACHE_TTL_MS,
  });

  if (!user || !user.isActive) {
    throw new Error("Account deactivated");
  }

  return { userId: decoded.userId, role: user.role };
}

export async function authenticate(req, res, next) {
  let token = req.cookies?.token;

  if (!token && req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) return res.status(401).json({ message: "Unauthorized" });

  try {
    req.user = await verifyJwtAndActiveUser(token);
    next();
  } catch (err) {
    const status = err.message === "Account deactivated" ? 401 : 401;
    return res.status(status).json({ message: "Invalid or expired token." });
  }
}

// Optional: restrict to specific roles
export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden." });
    }
    next();
  };
}
