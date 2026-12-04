import type { JournalDetail } from "@/lib/queries";
import { getPublisherUrl, withBase } from "@/lib/site";

export async function JournalFooter({
  journal,
  basePath,
}: {
  journal: JournalDetail;
  basePath: string;
}) {
  const publisherUrl = await getPublisherUrl();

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
          <div>
            <span className="footer-head">THE JOURNAL</span>
            <a href={withBase(basePath, "about")}>About</a>
            <a href={withBase(basePath, "scope")}>Aims &amp; scope</a>
            <a href={withBase(basePath, "editorial-board")}>Editorial board</a>
            <a href={withBase(basePath, "policies")}>Policies</a>
          </div>
          <div>
            <span className="footer-head">FOR AUTHORS</span>
            <a href={withBase(basePath, "call-for-papers")}>Call for papers</a>
            <a href={withBase(basePath, "authors")}>Author guidelines</a>
            <a href={withBase(basePath, "submit")}>Submit your manuscript</a>
            <a href={withBase(basePath, "archives")}>Archives</a>
          </div>
          <div>
            <span className="footer-head">PUBLISHER</span>
            <a href={publisherUrl}>All journals</a>
            <a href={journal.contactEmail ? `mailto:${journal.contactEmail}` : "#"}>
              Contact
            </a>
            <a href={withBase(basePath, "policies")}>Publishing standards</a>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} {journal.publisher.name}</span>
          <span>Journal content is managed by the publisher.</span>
        </div>
      </footer>
      <div className="editor-note">
        {journal.isPublished
          ? "JOURNAL CONTENT IS MANAGED THROUGH THE CMS"
          : "SAMPLE JOURNAL · EDITORIAL CONTENT PENDING"}
      </div>
    </>
  );
}
