import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { sendEmail } from "./email";

export function activationExpiryHours() { return 48; }

export function makeActivationToken() {
  const raw = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(raw).digest("hex");
  const expiresAt = new Date(Date.now() + activationExpiryHours() * 60 * 60 * 1000);
  return { raw, tokenHash, expiresAt };
}

export async function issueActivationToken(userId: string) {
  const token = makeActivationToken();
  await db.accountActivationToken.create({ data: { userId, tokenHash: token.tokenHash, expiresAt: token.expiresAt } });
  return token;
}

export async function sendActivationEmail(user: { id: string; name: string; email: string }) {
  const { raw, expiresAt } = await issueActivationToken(user.id);
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "").replace(/\/$/, "");
  const url = `${base}/activate-account?token=${encodeURIComponent(raw)}`;
  const subject = "Activate your account";
  const text = `Dear ${user.name},\n\nPlease activate your Integris Journals account to continue:\n${url}\n\nThis link expires in ${activationExpiryHours()} hours. If you did not create this account, you can ignore this message.`;
  const result = await sendEmail({ to: user.email, subject, text, replyTo: undefined });
  await db.notification.create({
    data: {
      userId: user.id,
      recipientEmail: user.email,
      kind: "account.activation",
      subject,
      body: text,
      provider: result.provider,
      status: result.sent ? "SENT" : "FAILED",
      error: result.error ?? null,
      sentAt: result.sent ? new Date() : null,
    },
  });
  return { sent: result.sent, error: result.error ?? null, expiresAt };
}
