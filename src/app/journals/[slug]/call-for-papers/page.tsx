import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";
import { withBase } from "@/lib/site";

function formatDeadline(value: Date) {
  return new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(value);
}

export default async function CallForPapersPage({
  params,
}: PageProps<"/journals/[slug]/call-for-papers">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const isActive =
    journal.callForPapersActive &&
    Boolean(journal.callForPapersTitle || journal.callForPapersSummary);
  const callHref = journal.callForPapersUrl || withBase(basePath, "submit");

  return (
    <JournalCmsPage
      journal={journal}
      basePath={basePath}
      slug="call-for-papers"
      eyebrow="OPEN CALL"
      title="Call for<br><em>papers.</em>"
      lead="Current calls, thematic collections, deadlines, and submission instructions are managed by the journal's editorial team."
      sectionLeft="05 — CALL FOR PAPERS"
      sectionRight={isActive ? "OPEN CALL" : "EDITORIAL CONTENT PENDING"}
      sideLinks={[
        { label: "Current call", href: "#call" },
        { label: "Topics", href: "#topics" },
        { label: "How to submit", href: "#submit" },
      ]}
    >
      {isActive ? (
        <section className="call-panel" id="call">
          <span className="call-panel-kicker">Open call</span>
          <h2>{journal.callForPapersTitle || "Call for papers"}</h2>
          {journal.callForPapersSummary ? (
            <p className="call-panel-summary">
              {journal.callForPapersSummary}
            </p>
          ) : null}
          <div className="call-panel-foot">
            {journal.callForPapersDeadline ? (
              <span className="call-panel-deadline">
                <small>Submission deadline</small>
                <b>{formatDeadline(journal.callForPapersDeadline)}</b>
              </span>
            ) : null}
            <a className="button-dark" href={callHref}>
              {journal.callForPapersUrl ? "View call details" : "Submit to this call"}
            </a>
          </div>
        </section>
      ) : null}
    </JournalCmsPage>
  );
}
