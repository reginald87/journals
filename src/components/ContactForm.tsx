"use client";

import { useActionState } from "react";
import { submitContactForm, type ContactState } from "@/lib/contact-actions";

const initial: ContactState = { ok: false, message: "" };

export function ContactForm({ journalSlug = "" }: { journalSlug?: string }) {
  const [state, action, pending] = useActionState(submitContactForm, initial);
  return (
    <form action={action} className="contact-form" style={{ display: "grid", gap: 16, maxWidth: 720 }}>
      <input type="hidden" name="journalSlug" value={journalSlug} />
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label style={{ display: "grid", gap: 6 }}>
        <span>Name</span>
        <input name="name" required minLength={2} style={{ padding: "12px 14px", border: "1px solid #d8d2c8" }} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        <span>Email</span>
        <input name="email" type="email" required style={{ padding: "12px 14px", border: "1px solid #d8d2c8" }} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        <span>Subject</span>
        <input name="subject" style={{ padding: "12px 14px", border: "1px solid #d8d2c8" }} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        <span>Message</span>
        <textarea name="message" required minLength={10} rows={7} style={{ padding: "12px 14px", border: "1px solid #d8d2c8", resize: "vertical" }} />
      </label>
      {state.message ? (
        <p role="status" style={{ margin: 0, color: state.ok ? "#1f6a45" : "#a12626" }}>{state.message}</p>
      ) : null}
      <div>
        <button type="submit" disabled={pending} style={{ padding: "12px 20px", background: "#172b4d", color: "#fff", border: 0, cursor: "pointer" }}>
          {pending ? "Sending..." : "Send message"}
        </button>
      </div>
    </form>
  );
}