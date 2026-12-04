import { notFound } from "next/navigation";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { SubmissionForm } from "@/components/journal/SubmissionForm";
import { getJournalContext } from "@/lib/journal-context";
import { getSections } from "@/lib/queries";
import { withBase } from "@/lib/site";

export default async function SubmitPage({
  params,
}: PageProps<"/journals/[slug]/submit">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const sections = await getSections(journal.id);

  return (
    <main className="container">
      <PageHero
        eyebrow="OJS-STYLE AUTHOR WORKFLOW"
        title="Submit your<br><em>manuscript.</em>"
        lead="Begin a submission by providing the manuscript metadata, author details, and any suggested reviewers. The editorial team will handle the next stage."
      />
      <SectionOverline left="06 — SUBMISSION" right="AUTHOR-INITIATED" />
      <section className="submission-shell">
        <SubmissionForm
          journalSlug={journal.slug}
          sections={sections.map((section) => ({
            id: section.id,
            name: section.name,
          }))}
        />
        <aside className="submission-aside">
          <h2>What happens next</h2>
          <p>
            This creates a submission record for the journal. Suggested
            reviewers are recommendations only — editors select reviewers and
            make every editorial decision.
          </p>
          <ol className="submission-steps">
            <li>Editorial assessment of the submission metadata.</li>
            <li>Reviewer selection and invitation by the editor.</li>
            <li>Peer review and a first editorial decision.</li>
            <li>Revision, copyediting, production, and publication.</li>
          </ol>
          <p style={{ marginTop: 20 }}>
            Before submitting, read the{" "}
            <a
              href={withBase(basePath, "authors")}
              style={{ borderBottom: "1px solid currentColor" }}
            >
              author guidelines
            </a>{" "}
            and{" "}
            <a
              href={withBase(basePath, "policies")}
              style={{ borderBottom: "1px solid currentColor" }}
            >
              journal policies
            </a>
            .
          </p>
          {journal.submissionEmail ? (
            <p>
              Questions can be sent to{" "}
              <a href={`mailto:${journal.submissionEmail}`}>
                {journal.submissionEmail}
              </a>
              .
            </p>
          ) : (
            <div className="editor-placeholder">
              EDITOR: ADD A SUBMISSION EMAIL FOR AUTHOR ENQUIRIES
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
