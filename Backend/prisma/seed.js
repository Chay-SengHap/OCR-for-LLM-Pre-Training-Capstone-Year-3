import 'dotenv/config';
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

async function main() {
  const usersToSeed = [
    {
      username: "senghab",
      email: "senghab@gmail.com",
      password: "senghab123",
      firstName: "Seng",
      lastName: "Hab",
      role: "ADMIN",
    },
    {
      username: "srongchhay",
      email: "srongchhay@gmail.com",
      password: "srongchhay123",
      firstName: "Srong",
      lastName: "Chhay",
      role: "ANNOTATOR",
    },
    {
      username: "senghap",
      email: "senghap@gmail.com",
      password: "senghap123",
      firstName: "Chay",
      lastName: "Senghap",
      role: "ANNOTATOR",
    },
    {
      username: "kimsorng",
      email: "kimsorng@gmail.com",
      password: "kimsorng123",
      firstName: "Sarong",
      lastName: "Kimsorng",
      role: "ANNOTATOR",
    },
    {
      username: "sorayuth",
      email: "sorayuth@gmail.com",
      password: "sorayuth123",
      firstName: "Roth",
      lastName: "Sorayuth",
      role: "ANNOTATOR",
    },
    {
      username: "veasna",
      email: "veasna@gmail.com",
      password: "veasna123",
      firstName: "Chan",
      lastName: "Veasna",
      role: "ANNOTATOR",
    },
    {
      username: "sreyka",
      email: "sreyka@gmail.com",
      password: "sreyka123",
      firstName: "Heng",
      lastName: "Sreyka",
      role: "ANNOTATOR",
    },
  ];

  for (const user of usersToSeed) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    const seededUser = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        passwordHash,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        username: user.username,
      },
      create: {
        username: user.username,
        email: user.email,
        passwordHash,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    });

    console.log(`Seeded (${seededUser.role}): ${seededUser.email} (username: ${seededUser.username})`);
  }

  console.log("✅ Seed finished successfully.");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
