"use server";

import { sendEmail } from "@/lib/email";
import { db } from "@/lib/db";

export type ContactState = { ok: boolean; message: string };

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function submitContactForm(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const subject = text(formData, "subject") || "Website enquiry";
  const message = text(formData, "message");
  const journalSlug = text(formData, "journalSlug");
  const website = text(formData, "website"); // honeypot

  if (website) return { ok: true, message: "Thank you. Your message has been received." };
  if (name.length < 2) return { ok: false, message: "Please enter your name." };
  if (!isEmail(email)) return { ok: false, message: "Please enter a valid email address." };
  if (message.length < 10) return { ok: false, message: "Please enter a message (at least 10 characters)." };

  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });
  let to = publisher?.contactEmail || process.env.SMTP_FROM || "";
  let scope = publisher?.name || "Integris Journals";

  if (journalSlug) {
    const journal = await db.journal.findUnique({ where: { slug: journalSlug }, select: { name: true, contactEmail: true, submissionEmail: true } });
    if (journal) {
      to = journal.contactEmail || journal.submissionEmail || to;
      scope = journal.name;
    }
  }

  if (!to) {
    return { ok: false, message: "Contact email is not configured yet. Please try again later." };
  }

  const body = [
    `New contact form message (${scope})`,
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${subject}`,
    "",
    message,
  ].join("\n");

  await db.contactMessage.create({
    data: {
      journalId: journalSlug ? (await db.journal.findUnique({ where: { slug: journalSlug }, select: { id: true } }))?.id ?? null : null,
      name,
      email,
      subject,
      message,
      status: "NEW",
    },
  });

  const result = await sendEmail({
    to,
    replyTo: email,
    subject: `[Contact] ${subject} - ${scope}`,
    text: body,
  });

  if (!result.sent) {
    return { ok: true, message: "Thank you. Your message has been received." };
  }
  return { ok: true, message: "Thank you. Your message has been sent." };
}