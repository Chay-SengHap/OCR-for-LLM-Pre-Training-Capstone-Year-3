
import "dotenv/config";
import express from "express";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const app = express();
app.use(express.json());

// 1. Configure Prisma to connect to Supabase PostgreSQL
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from your .env file");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// 2. Test the database connection and retrieve users
app.get("/test-db", async (req, res) => {
  try {
    const users = await prisma.users.findMany();

    res.status(200).json({
      success: true,
      message: "Successfully connected to PostgreSQL!",
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Database query failed:", error);

    res.status(500).json({
      success: false,
      message: "Database query failed",
      error: error.message,
    });
  }
});

// 3. Insert a new user
app.post("/test-db/users", async (req, res) => {
  try {
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid name",
      });
    }

    const user = await prisma.users.create({
      data: {
        name: name.trim(),
      },
    });

    return res.status(201).json({
      success: true,
      message: "User inserted successfully!",
      user,
    });
  } catch (error) {
    console.error("User insertion failed:", error);

    return res.status(500).json({
      success: false,
      message: "Could not insert user",
      error: error.message,
    });
  }
});

// 4. Start the test server
const PORT = 4000;

const server = app.listen(PORT, () => {
  console.log(`Test server running at http://localhost:${PORT}`);
});

// 5. Disconnect Prisma when stopping the server
async function shutdown() {
  console.log("\nClosing database connection...");

  try {
    await prisma.$disconnect();
    server.close(() => process.exit(0));
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
