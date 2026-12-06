import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";
import { formatMoney } from "@/lib/money";

export default async function AuthorsPage({
  params,
}: PageProps<"/journals/[slug]/authors">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug="authors"
      eyebrow="AUTHOR RESOURCES"
      title="Prepare your<br><em>manuscript.</em>"
      lead="Find the journal's author instructions, file requirements, and submission steps. Editors will publish the approved requirements here."
      sectionLeft="04 — FOR AUTHORS"
      sectionRight="EDITORIAL CONTENT PENDING"
      sideLinks={[
        { label: "Before you submit", href: "#preparation" },
        { label: "Required files", href: "#files" },
        { label: "Submission steps", href: "#submission" },
        { label: "Suggested reviewers", href: "#reviewers" },
      ]}
    >
      <div className="fee-note">
        <span>Article processing charge</span>
        {context.journal.apcAmount ? (
          <>
            <b>
              {formatMoney(
                context.journal.apcAmount,
                context.journal.apcCurrency,
              )}
            </b>
            <p>
              {context.journal.apcDescription ||
                "Payable only if the manuscript is accepted. Flutterwave, PayPal, and Paystack are supported where available."}
            </p>
          </>
        ) : (
          <>
            <b>No APC</b>
            <p>
              This journal does not charge an article processing fee to publish
              accepted manuscripts.
            </p>
          </>
        )}
      </div>
    </JournalCmsPage>
  );
}
