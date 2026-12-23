"use server";

import { createHash } from "node:crypto";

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
import { sendActivationEmail } from "./account-activation";
import { sendEmail } from "./email";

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
  if (!user.emailVerifiedAt) {
    return { error: "Please activate your account first. Check your email for the activation link, or use the resend option below." };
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
  const next = String(formData.get("next") ?? "").trim();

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
          emailVerifiedAt: null,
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
          isActive: true,
          emailVerifiedAt: null,
        },
      });

  try {
    await sendActivationEmail({ id: user.id, name: user.name, email: user.email });
  } catch (error) {
    console.error("Could not send the account activation email.", error);
  }

  const loginNext = safeNext(next, "/author");
  redirect(`/login?activate=1&email=${encodeURIComponent(email)}&next=${encodeURIComponent(loginNext)}`);
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
export type PasswordResetState = { error?: string; success?: boolean };

function resetSecret() {
  return process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "dev-insecure-auth-secret";
}

function signResetToken(payload: string) {
  return createHash("sha256").update(`${payload}.${resetSecret()}`).digest("hex");
}

function makeResetToken(userId: string, email: string) {
  const exp = Date.now() + 1000 * 60 * 60;
  const payload = Buffer.from(JSON.stringify({ uid: userId, email, exp })).toString("base64url");
  const sig = signResetToken(payload);
  return `${payload}.${sig}`;
}

function readResetToken(token: string) {
  const [payload, sig] = token.split(".");
  if (!payload || !sig || signResetToken(payload) !== sig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid: string; email: string; exp: number };
    if (!data?.uid || !data?.email || !data?.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export async function requestPasswordReset(
  _previous: PasswordResetState,
  formData: FormData,
): Promise<PasswordResetState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!isValidEmail(email)) return { error: "Enter a valid email address." };
  const user = await db.user.findUnique({ where: { email } });
  if (user && user.isActive) {
    const token = makeResetToken(user.id, user.email);
    const base = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "").replace(/\/$/, "");
    const url = `${base}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = "Reset your password";
    const text = `Use this link to reset your password:\n\n${url}\n\nThis link expires in 1 hour.`;
    try {
      const result = await sendEmail({ to: user.email, subject, text });
      await db.notification.create({ data: { userId: user.id, recipientEmail: user.email, kind: "password.reset_requested", subject, body: text, provider: result.provider, status: result.sent ? "SENT" : "FAILED", error: result.error ?? null, sentAt: result.sent ? new Date() : null } });
    } catch (error) {
      console.error("Could not send password reset.", error);
    }
  }
  return { success: true };
}

export async function resetPassword(
  _previous: PasswordResetState,
  formData: FormData,
): Promise<PasswordResetState> {
  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (!token) return { error: "Reset link is invalid." };
  if (password.length < 8) return { error: "Choose a password of at least 8 characters." };
  if (password !== confirmPassword) return { error: "The passwords do not match." };
  const data = readResetToken(token);
  if (!data) return { error: "This reset link is invalid or has expired." };
  const user = await db.user.findUnique({ where: { id: data.uid } });
  if (!user || !user.isActive || normalizeEmail(user.email) !== normalizeEmail(data.email)) {
    return { error: "This reset link is invalid or has expired." };
  }
  const passwordHash = await hashPassword(password);
  await db.user.update({ where: { id: user.id }, data: { passwordHash } });
  redirect("/login?reset=1");
}
