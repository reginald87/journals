import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const email = (process.env.RESET_ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.RESET_ADMIN_PASSWORD || "";

if (!email || !password) {
  console.log("Admin password reset skipped (RESET_ADMIN_EMAIL/RESET_ADMIN_PASSWORD not set).");
  process.exit(0);
}

const prisma = new PrismaClient();

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`Admin password reset failed: no user found for ${email}`);
    process.exit(1);
  }
  await prisma.user.update({
    where: { email },
    data: { passwordHash, role: "SUPER_ADMIN", isActive: true },
  });
  console.log(`Admin password updated for ${email}`);
} finally {
  await prisma.$disconnect();
}
