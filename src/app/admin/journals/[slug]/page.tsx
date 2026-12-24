import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import {
  deleteJournal,
  moveJournalHeroImage,
  removeJournalHeroImage,
  updateJournalSettings,
} from "@/lib/admin-actions";
import {
  DEFAULT_JOURNAL_EXPLORE,
  DEFAULT_JOURNAL_FOOTER,
  DEFAULT_JOURNAL_FOOTER_NOTE,
  DEFAULT_JOURNAL_STANDARDS,
  exploreToText,
  footerToText,
  parseExploreCards,
  parseFooterColumns,
  parseStandards,
  parseStringList,
  standardsToText,
} from "@/lib/cms-content";
import { mediaHref, parseImageItems } from "@/lib/media";
import { listStorageFiles } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Journal settings",
};

function textLines<T>(
  value: string | null,
  parse: (input: string | null | undefined) => T[],
  serialize: (items: T[]) => string,
  fallback: T[],
) {
  return serialize(value ? parse(value) : fallback);
}

export default async function JournalSettingsPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);
  const [heroImages, libraryFiles] = await Promise.all([
    Promise.resolve(parseImageItems(journal.heroImages)),
    listStorageFiles("media"),
  ]);
  const heroMetrics = parseStringList(journal.heroMetrics);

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
        <input type="hidden" name="journalSlug" value={journal.slug} />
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
            <label htmlFor="reviewTimeline">Review timeline (optional)</label>
            <input
              id="reviewTimeline"
              name="reviewTimeline"
              defaultValue={journal.reviewTimeline ?? ""}
              placeholder="Only if verified, e.g. Initial decision in 2-4 weeks"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="indexingNote">Indexing / identifiers note (optional)</label>
            <textarea
              id="indexingNote"
              name="indexingNote"
              defaultValue={journal.indexingNote ?? ""}
              placeholder="Only verified facts (e.g. DOI prefix, indexing/abstracting, archiving). No placeholders."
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
            <label htmlFor="logoFile">Journal logo</label>
            <input
              id="logoFile"
              name="logoFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Square mark, 512 × 512 px recommended (PNG or WebP, up to 8 MB).
            </span>
            {journal.logoUrl ? (
              <div className="admin-media-preview">
                <img src={mediaHref(journal.logoUrl) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeLogo" /> Remove current logo
                </label>
              </div>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor="coverFile">Cover image</label>
            <input
              id="coverFile"
              name="coverFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Portrait cover, 1200 × 1600 px (3:4) recommended, up to 8 MB.
            </span>
            {journal.coverUrl ? (
              <div className="admin-media-preview">
                <img src={mediaHref(journal.coverUrl) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeCover" /> Remove current cover
                </label>
              </div>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor="heroInterval">Hero slide duration (ms)</label>
            <input
              id="heroInterval"
              name="heroInterval"
              type="number"
              min="2000"
              step="500"
              defaultValue={journal.heroInterval}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="toplineNote">Masthead note</label>
            <input
              id="toplineNote"
              name="toplineNote"
              defaultValue={journal.toplineNote}
              placeholder="Shown in the thin strip above the journal header."
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="heroFiles">Hero carousel images</label>
            <input
              id="heroFiles"
              name="heroFiles"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Portrait banners, 1200 × 1500 px (4:5) recommended, up to 8 MB
              each. Uploaded images replace the generative cover in the journal
              hero carousel.
            </span>
            {heroImages.length ? (
              <div className="admin-media-grid">
                {heroImages.map((image, index) => (
                  <figure className="admin-media-item" key={image.key}>
                    <img
                      src={mediaHref(image.key) ?? ""}
                      alt=""
                      style={{
                        objectPosition: `${image.focalX}% ${image.focalY}%`,
                      }}
                    />
                    <figcaption>
                      <span className="admin-hint">
                        Slide {index + 1} of {heroImages.length}
                      </span>
                      <div className="admin-inline-actions">
                        <button
                          className="admin-button secondary"
                          type="submit"
                          name="move"
                          value={`${index}:up`}
                          formAction={moveJournalHeroImage}
                          formNoValidate
                          disabled={index === 0}
                        >
                          Move up
                        </button>
                        <button
                          className="admin-button secondary"
                          type="submit"
                          name="move"
                          value={`${index}:down`}
                          formAction={moveJournalHeroImage}
                          formNoValidate
                          disabled={index === heroImages.length - 1}
                        >
                          Move down
                        </button>
                        <button
                          className="admin-button secondary"
                          type="submit"
                          name="index"
                          value={index}
                          formAction={removeJournalHeroImage}
                          formNoValidate
                        >
                          Remove
                        </button>
                      </div>
                      <label>
                        Alt text
                        <input name={`alt:${index}`} defaultValue={image.alt} />
                      </label>
                      <label>
                        Caption
                        <input
                          name={`caption:${index}`}
                          defaultValue={image.caption}
                        />
                      </label>
                      <div className="admin-focal-row">
                        <label>
                          Focal X (%)
                          <input
                            name={`focalX:${index}`}
                            type="number"
                            min="0"
                            max="100"
                            defaultValue={image.focalX}
                          />
                        </label>
                        <label>
                          Focal Y (%)
                          <input
                            name={`focalY:${index}`}
                            type="number"
                            min="0"
                            max="100"
                            defaultValue={image.focalY}
                          />
                        </label>
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
          </div>
          {libraryFiles.length ? (
            <div className="admin-field full">
              <label>Add from media library</label>
              <span className="admin-hint">
                Tick one or more existing assets to append them to the hero.
              </span>
              <div className="admin-library-picker">
                {libraryFiles.map((file) => (
                  <label className="admin-library-option" key={file.key}>
                    <input
                      type="checkbox"
                      name="heroLibraryKeys"
                      value={file.key}
                    />
                    <img src={mediaHref(file.key) ?? ""} alt="" />
                    <span>{file.key}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          <div className="admin-field full">
            <label htmlFor="heroMetrics">Hero metrics</label>
            <textarea
              id="heroMetrics"
              name="heroMetrics"
              rows={4}
              defaultValue={heroMetrics.join("\n")}
              placeholder={"One metric per line, e.g. Peer-reviewed\nOpen access"}
            />
            <span className="admin-hint">
              Short facts shown in the hero strip. Leave blank to hide the strip.
            </span>
          </div>
          <div className="admin-field full">
            <label htmlFor="exploreCards">Explore cards</label>
            <textarea
              id="exploreCards"
              name="exploreCards"
              rows={6}
              defaultValue={textLines(
                journal.exploreCards,
                parseExploreCards,
                exploreToText,
                DEFAULT_JOURNAL_EXPLORE,
              )}
            />
            <span className="admin-hint">
              One card per line as <code>Tag | title | copy | href</code>.
            </span>
          </div>
          <div className="admin-field full">
            <label htmlFor="standards">Editorial standards</label>
            <textarea
              id="standards"
              name="standards"
              rows={6}
              defaultValue={textLines(
                journal.standards,
                parseStandards,
                standardsToText,
                DEFAULT_JOURNAL_STANDARDS,
              )}
            />
            <span className="admin-hint">
              One standard per line as <code>Title | copy | href</code>. The href is
              optional and defaults to the relevant journal policy or guidance page.
            </span>
          </div>
          <div className="admin-field full">
            <label htmlFor="footerColumns">Footer columns</label>
            <textarea
              id="footerColumns"
              name="footerColumns"
              rows={12}
              defaultValue={textLines(
                journal.footerColumns,
                parseFooterColumns,
                footerToText,
                DEFAULT_JOURNAL_FOOTER,
              )}
            />
            <span className="admin-hint">
              Columns are separated by a blank line. The first line is the column
              title; links follow as <code>Label | href</code>.
            </span>
          </div>
          <div className="admin-field full">
            <label htmlFor="footerNote">Footer note</label>
            <input
              id="footerNote"
              name="footerNote"
              defaultValue={journal.footerNote}
              placeholder={DEFAULT_JOURNAL_FOOTER_NOTE}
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

      <form className="admin-card admin-card-danger" action={deleteJournal}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Delete journal</h2>
        <p>
          Permanently removes this journal and its related content. This cannot
          be undone.
        </p>
        <div className="admin-form-actions">
          <button className="admin-button danger" type="submit">
            Delete journal
          </button>
        </div>
      </form>
    </>
  );
}
