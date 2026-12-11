"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "./admin";
import { db } from "./db";
import { sendEmail } from "./email";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function replyToContactMessage(formData: FormData) {
  const user = await requireStaff();
  const id = text(formData, "id");
  const replySubject = text(formData, "replySubject");
  const replyBody = text(formData, "replyBody");

  if (!id) redirect("/admin/contacts?error=Message+not+found.");

  const message = await db.contactMessage.findUnique({
    where: { id },
    include: { journal: { select: { name: true } } },
  });
  if (!message) redirect("/admin/contacts?error=Message+not+found.");

  // Access check: publisher admins can reply to all; others only to journals they can access.
  if (user.role !== "SUPER_ADMIN" && user.role !== "PUBLISHER_ADMIN") {
    if (!message.journalId) redirect("/admin/contacts?error=Not+allowed.");
    const membership = await db.journalMember.findFirst({
      where: { journalId: message.journalId, userId: user.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } },
      select: { id: true },
    });
    if (!membership) redirect("/admin/contacts?error=Not+allowed.");
  }

  if (!replySubject || replyBody.length < 2) {
    redirect(`/admin/contacts/${id}?error=Reply+subject+and+message+are+required.`);
  }

  const result = await sendEmail({
    to: message.email,
    replyTo: user.email,
    subject: replySubject,
    text: replyBody,
  });

  if (!result.sent) {
    redirect(`/admin/contacts/${id}?error=Could+not+send+reply.+Check+SMTP+settings.`);
  }

  await db.contactMessage.update({
    where: { id },
    data: {
      status: "REPLIED",
      replySubject,
      replyBody,
      repliedAt: new Date(),
      repliedById: user.id,
    },
  });

  revalidatePath("/admin/contacts");
  revalidatePath(`/admin/contacts/${id}`);
  redirect(`/admin/contacts/${id}?saved=Reply+sent.`);
}

export async function markContactMessageStatus(formData: FormData) {
  const user = await requireStaff();
  const id = text(formData, "id");
  const status = text(formData, "status") || "READ";
  const message = await db.contactMessage.findUnique({ where: { id }, select: { id: true, journalId: true } });
  if (!message) redirect("/admin/contacts?error=Message+not+found.");
  if (user.role !== "SUPER_ADMIN" && user.role !== "PUBLISHER_ADMIN") {
    if (!message.journalId) redirect("/admin/contacts?error=Not+allowed.");
    const membership = await db.journalMember.findFirst({
      where: { journalId: message.journalId, userId: user.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } },
      select: { id: true },
    });
    if (!membership) redirect("/admin/contacts?error=Not+allowed.");
  }
  await db.contactMessage.update({ where: { id }, data: { status } });
  revalidatePath("/admin/contacts");
  revalidatePath(`/admin/contacts/${id}`);
  redirect(`/admin/contacts/${id}?saved=Status+updated.`);
}
