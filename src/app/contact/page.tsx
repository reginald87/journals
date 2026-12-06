import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { getPublisher } from "@/lib/queries";
import "../directory.css";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const publisher = await getPublisher();
  return (
    <main className="page-wrap" style={{ padding: "72px 24px", maxWidth: 1100, margin: "0 auto" }}>
      <p className="eyebrow">CONTACT</p>
      <h1 style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", margin: "8px 0 16px" }}>Get in touch.</h1>
      <p style={{ maxWidth: 700, marginBottom: 32, color: "#5b564f" }}>
        Questions about the platform, journals, or publishing with Integris? Send us a message and we’ll direct it to the right team.
        {publisher?.contactEmail ? <> You can also email <a href={`mailto:${publisher.contactEmail}`}>{publisher.contactEmail}</a>.</> : null}
      </p>
      <ContactForm />
    </main>
  );
}