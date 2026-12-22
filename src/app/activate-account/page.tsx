import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createHash } from "node:crypto";

export default async function ActivateAccountPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const raw = typeof token === "string" ? token.trim() : "";
  if (!raw) redirect("/login?error=Invalid+activation+link");

  const tokenHash = createHash("sha256").update(raw).digest("hex");
  const record = await db.accountActivationToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!record || record.usedAt || record.expiresAt < new Date() || !record.user.isActive) {
    redirect("/login?error=Activation+link+is+invalid+or+expired");
  }

  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
    db.accountActivationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    db.accountActivationToken.deleteMany({ where: { userId: record.userId, usedAt: null, id: { not: record.id } } }),
  ]);

  redirect("/login?activated=1");
}
