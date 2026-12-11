"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "./admin";
import { db } from "./db";
import { hashPassword, normalizeEmail, verifyPassword } from "./auth";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function updateAccountProfile(formData: FormData) {
  const user = await requireStaff();
  const name = text(formData, "name");
  const email = normalizeEmail(text(formData, "email"));

  if (name.length < 2) redirect("/admin/account?error=Enter+your+full+name.");
  if (!isValidEmail(email)) redirect("/admin/account?error=Enter+a+valid+email+address.");

  const existing = await db.user.findUnique({ where: { email } });
  if (existing && existing.id !== user.id) {
    redirect("/admin/account?error=That+email+address+is+already+in+use.");
  }

  await db.user.update({
    where: { id: user.id },
    data: { name, email },
  });

  revalidatePath("/admin/account");
  redirect("/admin/account?saved=Profile+updated.");
}

export async function changeAccountPassword(formData: FormData) {
  const user = await requireStaff();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (user.passwordHash) {
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) redirect("/admin/account?error=Current+password+is+not+correct.");
  }

  if (password.length < 8) {
    redirect("/admin/account?error=Choose+a+password+of+at+least+8+characters.");
  }
  if (password !== confirmPassword) {
    redirect("/admin/account?error=The+passwords+do+not+match.");
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password) },
  });

  revalidatePath("/admin/account");
  redirect("/admin/account?saved=Password+updated.");
}
