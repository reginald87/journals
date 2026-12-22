"use server";
import { redirect } from "next/navigation";
import { db } from "./db";
import { sendActivationEmail } from "./account-activation";
import { normalizeEmail } from "./auth";

export async function resendActivation(_prev: { error?: string; sent?: boolean }, formData: FormData) {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) return { error: "Enter your email address." };
  const user = await db.user.findUnique({ where: { email } });
  if (user && user.isActive && !user.emailVerifiedAt && user.passwordHash) {
    try { await sendActivationEmail({ id: user.id, name: user.name, email: user.email }); } catch { return { error: "Could not send activation email. Please try again." }; }
  }
  return { sent: true };
}
