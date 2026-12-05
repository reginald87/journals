import { notFound } from "next/navigation";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { SubmitPanel } from "@/components/journal/SubmitPanel";
import { getCurrentUser } from "@/lib/auth";
import { getJournalContext } from "@/lib/journal-context";
import { formatMoney } from "@/lib/money";
import { getSections } from "@/lib/queries";
import { withBase } from "@/lib/site";

export default async function SubmitPage({
  params,
}: PageProps<"/journals/[slug]/submit">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const [sections, user] = await Promise.all([
    getSections(journal.id),
    getCurrentUser(),
  ]);

  return (
    <main className="container">
      <PageHero
        eyebrow="AUTHOR SUBMISSION WORKFLOW"
        title="Submit your<br><em>manuscript.</em>"
        lead="Create your author account first, then upload your manuscript and provide the manuscript metadata, author details, and any suggested reviewers. The editorial team will handle the next stage."
      />
      <SectionOverline left="06 — SUBMISSION" right="AUTHOR-INITIATED" />
      <section className="submission-shell">
        <SubmitPanel
          journalSlug={journal.slug}
          sections={sections.map((section) => ({
            id: section.id,
            name: section.name,
          }))}
          isSignedIn={Boolean(user)}
          defaultAuthorName={user?.name}
          defaultAuthorEmail={user?.email}
          defaultAuthorAffiliation={user?.affiliation}
          defaultAuthorOrcid={user?.orcid ?? undefined}
          nextHref={withBase(basePath, "submit")}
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
          {journal.apcAmount ? (
            <div className="submission-fee">
              <span>Article processing charge</span>
              <b>{formatMoney(journal.apcAmount, journal.apcCurrency)}</b>
              <p>
                {journal.apcDescription ||
                  "Payable only if the manuscript is accepted. Payment can be made by Flutterwave, PayPal, or Paystack."}
              </p>
            </div>
          ) : null}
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
              The editorial office will share submission contact details after the journal is set up.
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
