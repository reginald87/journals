"use client";

import { useActionState } from "react";
import { submitContactForm, type ContactState } from "@/lib/contact-actions";

const initial: ContactState = { ok: false, message: "" };

export function ContactForm({ journalSlug = "" }: { journalSlug?: string }) {
  const [state, action, pending] = useActionState(submitContactForm, initial);
  return (
    <form action={action} className="contact-form">
      <input type="hidden" name="journalSlug" value={journalSlug} />
      <div className="contact-hp" aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="contact-form-grid">
        <label className="contact-field">
          <span>Full name</span>
          <input name="name" required minLength={2} placeholder="Your name" />
        </label>
        <label className="contact-field">
          <span>Email address</span>
          <input name="email" type="email" required placeholder="you@example.com" />
        </label>
      </div>
      <label className="contact-field">
        <span>Subject</span>
        <input name="subject" placeholder="How can we help?" />
      </label>
      <label className="contact-field">
        <span>Message</span>
        <textarea name="message" required minLength={10} rows={7} placeholder="Tell us a little about your enquiry..." />
      </label>
      {state.message ? (
        <p role="status" className={`contact-status ${state.ok ? "ok" : "error"}`}>{state.message}</p>
      ) : null}
      <div className="contact-actions">
        <button type="submit" disabled={pending} className="contact-submit">
          {pending ? "Sending..." : "Send message"}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg>
        </button>
        <span className="contact-note">We&apos;ll reply by email.</span>
      </div>
    </form>
  );
}
