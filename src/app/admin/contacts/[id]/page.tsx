import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/admin";
import { db } from "@/lib/db";
import { markContactMessageStatus, replyToContactMessage } from "@/lib/contact-admin-actions";

export const metadata: Metadata = { title: "Contact message" };

export default async function AdminContactMessagePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireStaff();

  const message = await db.contactMessage.findUnique({
    where: { id },
    include: {
      journal: { select: { name: true, slug: true } },
      repliedBy: { select: { name: true, email: true } },
    },
  });
  if (!message) notFound();

  if (user.role !== "SUPER_ADMIN" && user.role !== "PUBLISHER_ADMIN") {
    if (!message.journalId) redirect("/admin/contacts?error=Not+allowed.");
    const membership = await db.journalMember.findFirst({
      where: { journalId: message.journalId, userId: user.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } },
      select: { id: true },
    });
    if (!membership) redirect("/admin/contacts?error=Not+allowed.");
  }

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">CONTACT MESSAGE</p>
          <h1 className="admin-title">Message <em>details.</em></h1>
          <p className="admin-lead"><Link className="admin-link" href="/admin/contacts">Back to messages</Link></p>
        </div>
      </header>

      {query.saved ? <div className="admin-flash success" role="status">{query.saved}</div> : null}
      {query.error ? <div className="admin-flash error" role="alert">{query.error}</div> : null}

      <div className="admin-card">
        <h2>{message.subject}</h2>
        <p><strong>From:</strong> {message.name} &lt;{message.email}&gt;</p>
        <p><strong>Journal:</strong> {message.journal?.name ?? "Publisher / general"}</p>
        <p><strong>Received:</strong> {new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short" }).format(message.createdAt)}</p>
        <p><strong>Status:</strong> {message.status}</p>
        <div style={{ whiteSpace: "pre-wrap", padding: 16, background: "#faf8f4", border: "1px solid #e6e0d6", marginTop: 16 }}>
          {message.message}
        </div>
        <div className="admin-form-actions" style={{ marginTop: 16 }}>
          <form action={markContactMessageStatus}>
            <input type="hidden" name="id" value={message.id} />
            <input type="hidden" name="status" value="READ" />
            <button className="admin-button secondary" type="submit">Mark as read</button>
          </form>
        </div>
      </div>

      <form className="admin-card" action={replyToContactMessage}>
        <input type="hidden" name="id" value={message.id} />
        <h2>Reply</h2>
        <p>Send a reply to <strong>{message.email}</strong>. This uses your configured SMTP settings.</p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="replySubject">Subject</label>
            <input id="replySubject" name="replySubject" defaultValue={`Re: ${message.subject}`} required />
          </div>
          <div className="admin-field full">
            <label htmlFor="replyBody">Message</label>
            <textarea id="replyBody" name="replyBody" rows={10} defaultValue={message.replyBody ?? `Dear ${message.name},\n\n`} required />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">Send reply</button>
        </div>
        {message.repliedAt ? (
          <p className="admin-hint" style={{ marginTop: 12 }}>
            Last replied {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(message.repliedAt)}
            {message.repliedBy ? ` by ${message.repliedBy.name}` : ""}.
          </p>
        ) : null}
      </form>
    </>
  );
}
