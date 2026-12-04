"use server";

import { redirect } from "next/navigation";
import { db } from "./db";
import {
  canManageCms,
  clearSession,
  createSession,
  hashPassword,
  homePathForRole,
  normalizeEmail,
  verifyPassword,
} from "./auth";
import { notifyAccountCreated } from "./notifications";

export type LoginState = {
  error?: string;
};

export type RegisterState = {
  error?: string;
};

const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.7km4h9x6zQ4L9c.qDLkKrYQ8yC8u9kK";

function safeNext(value: string, fallback: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "").trim();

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

  const fallback = homePathForRole(user.role);
  const requested = safeNext(next, fallback);
  const target =
    requested.startsWith("/admin") && !canManageCms(user.role)
      ? "/author"
      : requested;

  redirect(target);
}

export async function register(
  _previous: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const affiliation = String(formData.get("affiliation") ?? "").trim();
  const orcid = String(formData.get("orcid") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (name.length < 2) {
    return { error: "Enter your full name." };
  }
  if (!isValidEmail(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < 8) {
    return { error: "Choose a password of at least 8 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing?.passwordHash) {
    return {
      error:
        "An account already exists for this email address. Sign in instead.",
    };
  }

  const passwordHash = await hashPassword(password);
  const user = existing
    ? await db.user.update({
        where: { id: existing.id },
        data: {
          name,
          affiliation,
          orcid: orcid || null,
          passwordHash,
          isActive: true,
        },
      })
    : await db.user.create({
        data: {
          name,
          email,
          affiliation,
          orcid: orcid || null,
          passwordHash,
          role: "AUTHOR",
        },
      });

  await createSession(user.id);

  try {
    await notifyAccountCreated({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    console.error("Could not send the account creation email.", error);
  }

  redirect("/author");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
