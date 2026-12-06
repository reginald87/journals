import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import { updateJournalSettings } from "@/lib/admin-actions";

export const metadata: Metadata = {
  title: "Journal settings",
};

export default async function JournalSettingsPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  return (
    <>
      {query.saved ? (
        <div className="admin-flash success" role="status">
          Journal settings saved.
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <div className="admin-note">
        Only publish facts that the publisher has approved. ISSNs, frequency,
        access model, and review model should remain blank until verified.
      </div>

      <form className="admin-card" action={updateJournalSettings}>
        <input type="hidden" name="slug" value={journal.slug} />
        <h2>Identity and publication details</h2>
        <p>
          These settings drive the public journal site, metadata, and the
          journal&apos;s address on the network.
        </p>

        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="name">Journal title</label>
            <input id="name" name="name" defaultValue={journal.name} required />
          </div>
          <div className="admin-field">
            <label htmlFor="shortName">Short name</label>
            <input
              id="shortName"
              name="shortName"
              defaultValue={journal.shortName}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="discipline">Discipline</label>
            <input
              id="discipline"
              name="discipline"
              defaultValue={journal.discipline}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="slug">Slug</label>
            <input id="slug" name="slug" defaultValue={journal.slug} required />
            <span className="hint">Used in preview paths.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="subdomain">Subdomain</label>
            <input
              id="subdomain"
              name="subdomain"
              defaultValue={journal.subdomain}
              required
            />
            <span className="hint">Resolved by the host-routing proxy.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="tagline">Tagline</label>
            <input id="tagline" name="tagline" defaultValue={journal.tagline} />
          </div>
          <div className="admin-field">
            <label htmlFor="coverTitle">Cover title (HTML allowed)</label>
            <input
              id="coverTitle"
              name="coverTitle"
              defaultValue={journal.coverTitle}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="description">Journal description</label>
            <textarea
              id="description"
              name="description"
              defaultValue={journal.description}
            />
            <span className="hint">
              Used in the directory card and as fallback metadata.
            </span>
          </div>
          <div className="admin-field">
            <label htmlFor="issn">ISSN</label>
            <input id="issn" name="issn" defaultValue={journal.issn ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="eissn">eISSN</label>
            <input id="eissn" name="eissn" defaultValue={journal.eissn ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="frequency">Publication frequency</label>
            <input
              id="frequency"
              name="frequency"
              defaultValue={journal.frequency ?? ""}
              placeholder="Leave blank until approved"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="accessModel">Access model</label>
            <input
              id="accessModel"
              name="accessModel"
              defaultValue={journal.accessModel ?? ""}
              placeholder="Leave blank until approved"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="peerReviewModel">Peer review model</label>
            <input
              id="peerReviewModel"
              name="peerReviewModel"
              defaultValue={journal.peerReviewModel ?? ""}
              placeholder="Leave blank until approved"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="contactEmail">Editorial office email</label>
            <input
              id="contactEmail"
              name="contactEmail"
              type="email"
              defaultValue={journal.contactEmail ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="submissionEmail">Submission enquiries email</label>
            <input
              id="submissionEmail"
              name="submissionEmail"
              type="email"
              defaultValue={journal.submissionEmail ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Directory order</label>
            <input
              id="sortOrder"
              name="sortOrder"
              type="number"
              defaultValue={journal.sortOrder}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="apcAmount">Article processing charge</label>
            <input
              id="apcAmount"
              name="apcAmount"
              type="number"
              min="0"
              step="0.01"
              defaultValue={
                journal.apcAmount ? (journal.apcAmount / 100).toFixed(2) : ""
              }
              placeholder="Leave blank for no fee"
            />
            <span className="hint">
              Charged after acceptance. Leave blank when the journal has no fee.
            </span>
          </div>
          <div className="admin-field">
            <label htmlFor="apcCurrency">APC currency</label>
            <select
              id="apcCurrency"
              name="apcCurrency"
              defaultValue={journal.apcCurrency}
            >
              {["USD", "NGN", "GBP", "EUR", "GHS", "KES", "ZAR", "CAD", "AUD"].map(
                (currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ),
              )}
            </select>
            <span className="hint">
              Flutterwave, PayPal, and Paystack availability depends on the
              currency selected.
            </span>
          </div>
          <div className="admin-field full">
            <label htmlFor="apcDescription">APC note</label>
            <textarea
              id="apcDescription"
              name="apcDescription"
              defaultValue={journal.apcDescription}
              placeholder="Optional note shown to authors, e.g. what the charge covers."
            />
          </div>

          <div className="admin-field full">
            <label htmlFor="callForPapersTitle">Call for papers title</label>
            <input
              id="callForPapersTitle"
              name="callForPapersTitle"
              defaultValue={journal.callForPapersTitle}
              placeholder="e.g. Special issue: Climate resilience in practice"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="callForPapersSummary">Call for papers summary</label>
            <textarea
              id="callForPapersSummary"
              name="callForPapersSummary"
              defaultValue={journal.callForPapersSummary}
              placeholder="Topics, scope, and submission guidance for the open call."
            />
          </div>
          <div className="admin-field">
            <label htmlFor="callForPapersDeadline">Submission deadline</label>
            <input
              id="callForPapersDeadline"
              name="callForPapersDeadline"
              type="date"
              defaultValue={
                journal.callForPapersDeadline
                  ? journal.callForPapersDeadline.toISOString().slice(0, 10)
                  : ""
              }
            />
          </div>
          <div className="admin-field">
            <label htmlFor="callForPapersUrl">Call details link</label>
            <input
              id="callForPapersUrl"
              name="callForPapersUrl"
              defaultValue={journal.callForPapersUrl ?? ""}
              placeholder="Optional external call URL"
            />
          </div>
          <div className="admin-field full">
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="callForPapersActive"
                defaultChecked={journal.callForPapersActive}
              />
              <span>
                Show this call for papers on the journal home and directory
              </span>
            </label>
          </div>

          <div className="admin-field full">
            <label htmlFor="heroKicker">Home hero kicker</label>
            <input
              id="heroKicker"
              name="heroKicker"
              defaultValue={journal.heroKicker}
              placeholder="e.g. PEER-REVIEWED · OPEN RESEARCH"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="heroTitle">Home hero title (HTML allowed)</label>
            <input
              id="heroTitle"
              name="heroTitle"
              defaultValue={journal.heroTitle}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="heroSubtitle">Home hero subtitle</label>
            <textarea
              id="heroSubtitle"
              name="heroSubtitle"
              defaultValue={journal.heroSubtitle}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="accentColor">Accent colour</label>
            <input
              id="accentColor"
              name="accentColor"
              defaultValue={journal.accentColor}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="backgroundColor">Theme background</label>
            <input
              id="backgroundColor"
              name="backgroundColor"
              defaultValue={journal.backgroundColor}
            />
            <span className="hint">
              Used for the journal masthead and dark feature panels.
            </span>
          </div>
          <div className="admin-field">
            <label htmlFor="logoUrl">Logo URL</label>
            <input
              id="logoUrl"
              name="logoUrl"
              defaultValue={journal.logoUrl ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="coverUrl">Cover image URL</label>
            <input
              id="coverUrl"
              name="coverUrl"
              defaultValue={journal.coverUrl ?? ""}
            />
          </div>
          <div className="admin-field full">
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="isPublished"
                defaultChecked={journal.isPublished}
              />
              <span>Published on the public directory and subdomain</span>
            </label>
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={journal.isFeatured}
              />
              <span>
                Show in the &ldquo;Journals to know&rdquo; carousel on the
                publisher homepage
              </span>
            </label>
            <span className="hint">
              Carousel order follows the directory order above. Journal cards
              not featured remain in the full catalogue and subject grid.
            </span>
          </div>
        </div>

        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save journal settings
          </button>
          <span className="admin-hint">
            Changing the slug or subdomain changes the public address.
          </span>
        </div>
      </form>
    </>
  );
}
