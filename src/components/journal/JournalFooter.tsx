import type { JournalDetail } from "@/lib/queries";
import { parseFooterColumns } from "@/lib/cms-content";
import { DEFAULT_JOURNAL_FOOTER } from "@/lib/cms-content";
import { DEFAULT_JOURNAL_FOOTER_NOTE } from "@/lib/cms-content";
import { getPublisherUrl, withBase } from "@/lib/site";

export async function JournalFooter({
  journal,
  basePath,
}: {
  journal: JournalDetail;
  basePath: string;
}) {
  const publisherUrl = await getPublisherUrl();
  const footerColumns = parseFooterColumns(
    journal.footerColumns,
    DEFAULT_JOURNAL_FOOTER,
  );
  const footerNote = journal.footerNote || DEFAULT_JOURNAL_FOOTER_NOTE;

  function journalLink(href: string, contactEmail: string | null) {
    if (!href) return basePath || "/";
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    if (href === "publisher") return publisherUrl;
    if (href === "contact") {
      return contactEmail ? `mailto:${contactEmail}` : withBase(basePath, "contact");
    }
    return withBase(basePath, href);
  }

  return (
    <>
      <footer className="footer">
        <div className="container footer-top">
          <a className="wordmark footer-brand" href={basePath || "/"}>
            <span className="seal">{journal.name.charAt(0)}</span>
            <span className="brandtext">
              <b>{journal.name}</b>
              <small>{journal.publisher.name.toUpperCase()}</small>
            </span>
          </a>
          {footerColumns.map((column, columnIndex) => (
            <div key={`${column.title}-${columnIndex}`}>
              <span className="footer-head">{column.title}</span>
              {column.links.map((link) => (
                <a href={journalLink(link.href, journal.contactEmail)} key={link.label}>
                  {link.label}
                </a>
              ))}
            </div>
          ))}
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} {journal.publisher.name}</span>
          <span>{footerNote}</span>
        </div>
      </footer>

    </>
  );
}
