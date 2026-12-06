import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
import { getJournalContext } from "@/lib/journal-context";

export const metadata: Metadata = { title: "Contact" };

export default async function JournalContactPage({ params }: PageProps<"/journals/[slug]/contact">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();
  const { journal } = context;

  return (
    <main className="container" style={{ paddingTop: 48, paddingBottom: 72 }}>
      <p className="eyebrow"><i /> CONTACT</p>
      <h1 style={{ margin: "8px 0 16px" }}>Contact the journal.</h1>
      <p style={{ maxWidth: 700, marginBottom: 32, color: "#5b564f" }}>
        Questions about {journal.name}, submissions, or editorial matters? Send a message and the journal team will receive it.
        {journal.contactEmail ? <> You can also email <a href={`mailto:${journal.contactEmail}`}>{journal.contactEmail}</a>.</> : null}
      </p>
      <ContactForm journalSlug={journal.slug} />
    </main>
  );
}