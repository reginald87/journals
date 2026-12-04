"use server";

import { redirect } from "next/navigation";
import { db } from "./db";
import {
  clearSession,
  createSession,
  normalizeEmail,
  verifyPassword,
} from "./auth";

export type LoginState = {
  error?: string;
};

const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.7km4h9x6zQ4L9c.qDLkKrYQ8yC8u9kK";

function safeNext(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/admin";
}

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");

  if (!email || !password) {
    return { error: "Enter your email address and password." };
  }

  const user = await db.user.findUnique({ where: { email } });
  const passwordValid = await verifyPassword(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );

  if (!user || !user.passwordHash || !user.isActive || !passwordValid) {
    return { error: "The email address or password is not correct." };
  }

  await createSession(user.id);
  redirect(safeNext(next));
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
