import  'dotenv/config'
import  bcrypt from "bcryptjs"
import  prisma from "../config/prisma.js"


async function main() {
  // Admin User
  const adminPasswordHash = await bcrypt.hash("senghab123", 10);
  const admin = await prisma.user.upsert({
    where: { email: "senghab@gmail.com" },
    update: {},
    create: {
      username: "senghab",
      email: "senghab@gmail.com",
      passwordHash: adminPasswordHash,
      firstName: "Seng",
      lastName: "Hab",
      role: "ADMIN",
    },
  });

  // Annotator User
  const annotatorPasswordHash = await bcrypt.hash("srongchhay123", 10);
  const annotator = await prisma.user.upsert({
    where: { email: "srongchhay@gmail.com" },
    update: {},
    create: {
      username: "srongchhay",
      email: "srongchhay@gmail.com",
      passwordHash: annotatorPasswordHash,
      firstName: "Srong",
      lastName: "Chhay",
      role: "ANNOTATOR",
    },
  });



  console.log("✅ Seed finished successfully:");
  console.log("Seeded admin:", admin.email);
  console.log("Seeded annotator:", annotator.email);
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });



