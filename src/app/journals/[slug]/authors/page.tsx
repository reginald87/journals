import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";
import { formatMoney } from "@/lib/money";
import { withBase } from "@/lib/site";

export default async function AuthorsPage({
  params,
}: PageProps<"/journals/[slug]/authors">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();
  const { journal, basePath } = context;

  return (
    <JournalCmsPage
      journal={journal}
      basePath={basePath}
      slug="authors"
      eyebrow="AUTHOR RESOURCES"
      title="Prepare your<br><em>manuscript.</em>"
      lead="Practical guidance for preparing and submitting your manuscript. Final journal-specific requirements are published by the editorial office."
      sectionLeft="04 - FOR AUTHORS"
      sectionRight="AUTHOR GUIDANCE"
      sideLinks={[
        { label: "Before you submit", href: "#preparation" },
        { label: "Required files", href: "#files" },
        { label: "Submission steps", href: "#submission" },
        { label: "After submission", href: "#after" },
      ]}
      fallback={
        <>
          <h2 id="preparation">Before you submit</h2>
          <p className="large-copy">Make sure your work fits the journal’s scope and is ready for editorial review.</p>
          <ul>
            <li>Read the <a href={withBase(basePath, "scope")}>Aims &amp; scope</a> and confirm the manuscript matches the journal.</li>
            <li>Ensure the manuscript is original, accurate, and clearly written.</li>
            <li>Include author names, affiliations, and corresponding author contact details.</li>
            <li>Prepare an abstract, keywords, and any figures/tables referenced in the text.</li>
            <li>Disclose funding, conflicts of interest, and ethics approvals where relevant.</li>
          </ul>

          <h2 id="files">Required files</h2>
          <p>Have these ready before you start the online form:</p>
          <ul>
            <li><b>Manuscript file</b> (Word or PDF) with title, abstract, main text, and references.</li>
            <li><b>Cover letter</b> (optional but recommended) summarising the contribution and fit.</li>
            <li><b>Figures/tables</b> (if not embedded) with clear captions.</li>
            <li><b>Supplementary material</b> (optional) such as data, appendices, or protocols.</li>
          </ul>

          <h2 id="submission">Submission steps</h2>
          <ol>
            <li>Create an author account or sign in.</li>
            <li>Enter manuscript details, authors, and keywords.</li>
            <li>Upload your manuscript and any supporting files.</li>
            <li>Confirm declarations and submit.</li>
          </ol>
          <p><a className="button-dark" href={withBase(basePath, "submit")}>Start submission</a></p>

          <h2 id="after">After submission</h2>
          <p>Submissions receive editorial assessment, then peer review where appropriate. You can track status, messages, and decisions from your author dashboard. APCs, when applicable, are only charged after acceptance.</p>
          <p>Questions? {journal.submissionEmail ? <a href={`mailto:${journal.submissionEmail}`}>{journal.submissionEmail}</a> : journal.contactEmail ? <a href={`mailto:${journal.contactEmail}`}>{journal.contactEmail}</a> : <a href={withBase(basePath, "contact")}>Contact the editorial office</a>}.</p>
        </>
      }
    >
      <div className="fee-note">
        <span>Article processing charge</span>
        {journal.apcAmount ? (
          <>
            <b>{formatMoney(journal.apcAmount, journal.apcCurrency)}</b>
            <p>{journal.apcDescription || "Payable only if the manuscript is accepted."}</p>
          </>
        ) : (
          <>
            <b>No APC listed</b>
            <p>No article processing charge is currently listed for this journal. Confirm any applicable fees with the editorial office before submission.</p>
          </>
        )}
      </div>
    </JournalCmsPage>
  );
}
