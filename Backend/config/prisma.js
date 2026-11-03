import "dotenv/config";
import dns from "node:dns";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// Use fast reliable DNS (Google & Cloudflare) and prioritize IPv4 to eliminate residential DNS lag
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // fallback if system restricts dns.setServers
}
dns.setDefaultResultOrder("ipv4first");

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from your .env file");
}

// Persistent pool with SSL, warm connection pooling, and error recovery for Supabase
const pool = new pg.Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 300000,          // Keep warm connections alive for 5 minutes (prevents reconnect lag)
  connectionTimeoutMillis: 45000,      // Allow generous handshake window over international networks
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// Remove and handle any dropped or broken idle connections automatically
pool.on("error", (err) => {
  console.warn("Notice: Idle pg pool connection closed by server/pooler (auto-recovering):", err.message);
});

// Pre-warm the database pool immediately so initial user requests on page refresh are instant
pool.query("SELECT 1").catch((err) => {
  console.warn("Notice: Initial DB warm-up connection failed (will retry on demand):", err.message);
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

export default prisma;