import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set.");
}

const useInsecureSsl = connectionString.includes("sslmode=require");
const parsedUrl = new URL(connectionString);
if (useInsecureSsl) {
  parsedUrl.searchParams.delete("sslmode");
}

const adapter = new PrismaPg({
  connectionString: parsedUrl.toString(),
  ssl: useInsecureSsl ? { rejectUnauthorized: false } : undefined,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  const userPasswordHash = await bcrypt.hash("Shree@123", 10);

  // Remove old placeholder user and any associated attempts if present
  const oldPlaceholder = await prisma.user.findUnique({
    where: { email: "friend@upsc.local" },
    select: { id: true },
  });
  if (oldPlaceholder) {
    await prisma.attemptAnswer.deleteMany({
      where: { attempt: { userId: oldPlaceholder.id } },
    });
    await prisma.testAttempt.deleteMany({
      where: { userId: oldPlaceholder.id },
    });
    await prisma.user.deleteMany({
      where: { email: "friend@upsc.local" },
    });
  }

  const admin = await prisma.user.upsert({
    where: { email: "admin@upsc.local" },
    update: {
      name: "Admin",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
    create: {
      email: "admin@upsc.local",
      name: "Admin",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const user = await prisma.user.upsert({
    where: { email: "shailu@gmail.com" },
    update: {
      name: "Shailu",
      passwordHash: userPasswordHash,
      role: Role.USER,
    },
    create: {
      email: "shailu@gmail.com",
      name: "Shailu",
      passwordHash: userPasswordHash,
      role: Role.USER,
    },
  });

  console.log("Seeded users:", {
    admin: { id: admin.id, email: admin.email, role: admin.role },
    user: { id: user.id, email: user.email, role: user.role },
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
