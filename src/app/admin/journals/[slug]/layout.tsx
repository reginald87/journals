import Link from "next/link";
import { JournalAdminTabs } from "@/components/admin/JournalAdminTabs";
import { requireJournalAccess } from "@/lib/admin";

export default async function JournalAdminLayout({
  children,
  params,
}: LayoutProps<"/admin/journals/[slug]">) {
  const { slug } = await params;
  const { journal } = await requireJournalAccess(slug);

  return (
    <>
      <header className="admin-journal-head">
        <div>
          <p className="admin-overline">
            {journal.discipline || "JOURNAL"} ·{" "}
            {journal.isPublished ? "PUBLISHED" : "DRAFT"}
          </p>
          <h1>{journal.name}</h1>
          <div className="admin-journal-meta">
            <span>/{journal.slug}</span>
            <span>{journal.subdomain}</span>
            {journal.issn ? <span>ISSN {journal.issn}</span> : null}
          </div>
        </div>
        <div className="admin-actions">
          <Link
            className="admin-button secondary"
            href={`/journals/${journal.slug}`}
          >
            View public site ↗
          </Link>
        </div>
      </header>
      <JournalAdminTabs slug={journal.slug} />
      {children}
    </>
  );
}
