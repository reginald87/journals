import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { db } from "./db";

const SESSION_COOKIE = "rjp_session";
const SESSION_DAYS = 14;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: {
      token: hashToken(token),
      userId,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(domain ? { domain } : {}),
    expires: expiresAt,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { token: hashToken(token) } });
  }
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  cookieStore.delete({ name: SESSION_COOKIE, path: "/", ...(domain ? { domain } : {}) });
}

export const getCurrentUser = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { token: hashToken(token) },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt <= new Date() || !session.user.isActive) {
    await db.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  return session.user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required.");
  return user;
}

export async function requireAccount() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/author");
  }
  return user;
}

export function isPublisherAdmin(role: string) {
  return role === "SUPER_ADMIN" || role === "PUBLISHER_ADMIN";
}

export function canManageCms(role: string) {
  return isPublisherAdmin(role) || role === "JOURNAL_MANAGER" || role === "EDITOR";
}

export function homePathForRole(role: string) {
  if (canManageCms(role)) return "/admin";
  if (role === "REVIEWER") return "/reviewer";
  return "/author";
}

export async function requireReviewer() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/reviewer");
  }
  if (user.role !== "REVIEWER") {
    const [assignment, membership] = await Promise.all([
      db.reviewerAssignment.findFirst({
        where: { reviewerId: user.id },
        select: { id: true },
      }),
      db.journalMember.findFirst({
        where: { userId: user.id, isActive: true, role: "REVIEWER" },
        select: { id: true },
      }),
    ]);
    if (!assignment && !membership) {
      redirect(homePathForRole(user.role));
    }
  }
  return user;
}
