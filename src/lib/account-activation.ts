import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { sendEmail } from "./email";

export function activationExpiryHours() { return 48; }

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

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
  const subject = "Activate your Integris Journals account";
  const text = [
    `Dear ${user.name},`,
    "",
    "Thank you for creating an Integris Journals account.",
    "Please confirm your email address to activate your account:",
    url,
    "",
    `This link expires in ${activationExpiryHours()} hours.`,
    "If you did not create this account, you can ignore this message.",
    "",
    "Integris Journals",
  ].join("\n");
  const html = `<!doctype html>
<html><body style="margin:0;background:#f7f8fa;color:#172b4d;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f8fa;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e1e5ec;">
<tr><td style="padding:22px 30px;border-bottom:4px solid #172b4d;">
<div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5a6778;">Integris Scholarly Publications</div>
<div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.2;margin-top:6px;">Account activation</div>
</td></tr>
<tr><td style="padding:30px;font-size:15px;line-height:1.65;">
<p style="margin:0 0 14px;">Dear ${escapeHtml(user.name)},</p>
<p style="margin:0 0 14px;">Thank you for creating an Integris Journals account. Please confirm your email address to activate your account.</p>
<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#172b4d;color:#ffffff;padding:13px 22px;text-decoration:none;font-size:13px;font-weight:bold;">Activate account</a></p>
<p style="margin:0;color:#5a6778;font-size:13px;">This link expires in ${activationExpiryHours()} hours. If you did not create this account, you can ignore this message.</p>
</td></tr>
</table></td></tr></table></body></html>`;

  const result = await sendEmail({ to: user.email, subject, text, html });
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
