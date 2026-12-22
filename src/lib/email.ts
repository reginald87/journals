import nodemailer, { type Transporter } from "nodemailer";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

export type EmailResult = {
  provider: string;
  sent: boolean;
  error?: string;
};

let transporter: Transporter | null = null;

function smtpPort() {
  const port = Number.parseInt(process.env.SMTP_PORT ?? "587", 10);
  return Number.isFinite(port) ? port : 587;
}

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST) return null;

  const port = smtpPort();
  const secure =
    process.env.SMTP_SECURE === "true" ||
    process.env.SMTP_SECURE === "1" ||
    port === 465;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  });

  return transporter;
}

export function emailFrom() {
  return (
    process.env.SMTP_FROM ??
    process.env.EMAIL_FROM ??
    "Integris Scholarly Publications <no-reply@integris-scholarly.local>"
  );
}

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const transport = getTransporter();

  if (!transport) {
    const reason = "SMTP is not configured (SMTP_HOST missing).";
    console.info(
      [
        `[email:console] ${reason} Logging the message instead.`,
        `To: ${message.to}`,
        `Subject: ${message.subject}`,
        message.text,
      ].join("\n"),
    );
    return { provider: "console", sent: false, error: reason };
  }

  try {
    await transport.sendMail({
      from: emailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      replyTo: message.replyTo,
    });
    return { provider: "smtp", sent: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown email error.";
    console.error(`[email] Failed to send "${message.subject}" to ${message.to}: ${reason}`);
    return { provider: "smtp", sent: false, error: reason };
  }
}
