import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
import { getJournalContext } from "@/lib/journal-context";

export const metadata: Metadata = { title: "Contact" };

export default async function JournalContactPage({ params }: PageProps<"/journals/[slug]/contact">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();
  const { journal, basePath } = context;

  return (
    <main>
      <section className="contact-hero journal-contact-hero">
        <div className="container contact-hero-grid">
          <div>
            <p className="eyebrow">CONTACT THE JOURNAL</p>
            <h1>Get in touch with <em>{journal.shortName || journal.name}.</em></h1>
            <p className="hero-lead">
              Questions about submissions, editorial matters, scope, or this journal? Send a message and the journal team will receive it directly.
            </p>
            <div className="contact-trust">
              <span>Editorial office</span>
              <span>Author support</span>
              <span>Journal enquiries</span>
            </div>
          </div>
          <div className="contact-hero-card">
            <span className="contact-hero-card-label">Journal office</span>
            <h2>{journal.name}</h2>
            <p>Use the form and your message will be routed to this journal&apos;s contact desk.</p>
            {journal.contactEmail ? (
              <a className="contact-email-link" href={`mailto:${journal.contactEmail}`}>{journal.contactEmail}</a>
            ) : (
              <p className="contact-email-link">Contact email will be published soon.</p>
            )}
            <div className="contact-mini-notes">
              <div><strong>Submissions</strong><span>Manuscript and author questions</span></div>
              <div><strong>Editorial</strong><span>Scope and review enquiries</span></div>
              <div><strong>Publisher</strong><span>{journal.publisher.name}</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="contact-body">
        <div className="container contact-body-grid">
          <div className="contact-form-panel">
            <p className="eyebrow">Send a message</p>
            <h2>How can we help?</h2>
            <p className="contact-form-lead">Include as much detail as you can so the editorial team can respond quickly.</p>
            <ContactForm journalSlug={journal.slug} />
          </div>
          <aside className="contact-side">
            <div className="contact-side-card">
              <span className="contact-side-label">Before you write</span>
              <h3>Author guidelines</h3>
              <p>Review scope, formatting, and submission requirements before sending a manuscript enquiry.</p>
              <a className="text-link" href={`${basePath}/authors`}>For authors <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg></a>
            </div>
            <div className="contact-side-card">
              <span className="contact-side-label">Publish</span>
              <h3>Ready to submit?</h3>
              <p>Use the journal submission route when your manuscript is ready.</p>
              <a className="text-link" href={`${basePath}/submit`}>Submit manuscript <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg></a>
            </div>
            <div className="contact-side-card dark">
              <span className="contact-side-label">Response</span>
              <h3>Your message is logged.</h3>
              <p>Messages are delivered to the journal team and tracked in the publisher CMS.</p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
