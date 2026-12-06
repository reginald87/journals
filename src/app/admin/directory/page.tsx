import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin";
import {
  movePublisherHeroImage,
  removePublisherHeroImage,
  updateDirectorySettings,
} from "@/lib/admin-actions";
import { RichTextField } from "@/components/admin/RichTextField";
import {
  DEFAULT_ABOUT_INTRO,
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_PATHWAYS,
  DEFAULT_PRINCIPLES,
  DEFAULT_PUBLISH_CARDS,
  DEFAULT_PUBLISH_INTRO,
  DEFAULT_UTILITY_LINKS,
  footerToText,
  linksToText,
  parseFooterColumns,
  parseDirectoryCarousels,
  parseLinks,
  parsePathways,
  parsePrinciples,
  parsePublishCards,
  pathwaysToText,
  principlesToText,
  publishCardsToText,
} from "@/lib/cms-content";
import { mediaHref, parseImageItems } from "@/lib/media";
import { getPublishedJournals, getPublisher } from "@/lib/queries";
import { listStorageFiles } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Directory homepage",
};

function textLines<T>(
  value: string | null,
  parse: (input: string | null | undefined) => T[],
  serialize: (items: T[]) => string,
  fallback: T[],
) {
  return serialize(value ? parse(value) : fallback);
}

const sections = [
  {
    name: "showFeatured",
    label: "Featured journals carousel",
    hint: "The “Journals to know” carousel near the top of the directory.",
  },
  {
    name: "showSubjects",
    label: "Browse by subject",
    hint: "The subject grid linking to each journal.",
  },
  {
    name: "showCatalogue",
    label: "Full journal catalogue",
    hint: "The searchable catalogue of every published journal.",
  },
  {
    name: "showLatest",
    label: "Latest research",
    hint: "The carousel of recently published articles.",
  },
  {
    name: "showOpenCalls",
    label: "Open calls for papers",
    hint: "The band highlighting journals with active calls.",
  },
  {
    name: "showPublish",
    label: "Publish with us",
    hint: "The publishing pathway for authors, reviewers, and editors.",
  },
  {
    name: "showAbout",
    label: "About the publisher",
    hint: "The closing section describing the network.",
  },
] as const;

export default async function DirectoryAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const query = await searchParams;
  await requireStaff();
  const publisher = await getPublisher();

  if (!publisher) {
    return (
      <>
        <header className="admin-page-head">
          <div>
            <p className="admin-kicker">DIRECTORY</p>
            <h1 className="admin-title">
              Directory <em>homepage.</em>
            </h1>
          </div>
        </header>
        <div className="admin-warning">
          No publisher record exists. Run the database seed to create the
          publisher profile.
        </div>
      </>
    );
  }

  const [heroImages, libraryFiles, journals] = await Promise.all([
    Promise.resolve(parseImageItems(publisher.heroImages)),
    listStorageFiles("media"),
    getPublishedJournals(),
  ]);
  const carouselConfigs = parseDirectoryCarousels((publisher as { featuredCarousels?: string }).featuredCarousels);
  const carouselSlots = [...carouselConfigs, { eyebrow: "", title: "", lead: "", journalSlugs: [] as string[] }].slice(0, 8);
  const toggles = {
    showFeatured: publisher.showFeatured,
    showSubjects: publisher.showSubjects,
    showCatalogue: publisher.showCatalogue,
    showLatest: publisher.showLatest,
    showOpenCalls: publisher.showOpenCalls,
    showPublish: publisher.showPublish,
    showAbout: publisher.showAbout,
  };

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">DIRECTORY · HOMEPAGE</p>
          <h1 className="admin-title">
            Directory <em>homepage.</em>
          </h1>
          <p className="admin-lead">
            Control the public journal directory: hero carousel and image
            metadata, opening copy, the publishing pathway, footer content, and
            search/social metadata.
          </p>
        </div>
      </header>

      {query.saved ? (
        <div className="admin-flash success" role="status">
          Directory homepage saved.
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <form className="admin-card" action={updateDirectorySettings}>
        <h2>Search and social metadata</h2>
        <p>
          Used for the browser title, search results, and link previews for the
          public directory.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="seoTitle">Search title</label>
            <input
              id="seoTitle"
              name="seoTitle"
              defaultValue={publisher.seoTitle}
              placeholder="Journals — Integris Scholarly Publications"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="seoDescription">Search description</label>
            <textarea
              id="seoDescription"
              name="seoDescription"
              defaultValue={publisher.seoDescription}
              placeholder="A short summary shown in search results and link previews."
            />
          </div>
          <div className="admin-field">
            <label htmlFor="ogImageFile">Social sharing image</label>
            <input
              id="ogImageFile"
              name="ogImageFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Landscape, 1200 × 630 px recommended, up to 8 MB.
            </span>
            {publisher.ogImage ? (
              <div className="admin-media-preview">
                <img src={mediaHref(publisher.ogImage) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeOgImage" /> Remove current
                  social image
                </label>
              </div>
            ) : null}
          </div>
        </div>

        <h2>Hero banner</h2>
        <p>
          Upload landscape images to replace the text-led hero with a carousel.
          When images are present, the first image appears behind the directory
          introduction and the rest rotate automatically.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="heroKicker">Eyebrow</label>
            <input
              id="heroKicker"
              name="heroKicker"
              defaultValue={publisher.heroKicker}
              placeholder="The journal network"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="heroTitle">Headline</label>
            <input
              id="heroTitle"
              name="heroTitle"
              defaultValue={publisher.heroTitle}
              placeholder="Research with reach."
            />
          </div>
          <div className="admin-field full">
            <RichTextField
              name="heroLead"
              label="Introduction"
              rows={4}
              defaultValue={publisher.heroLead}
              hint="Leave blank to use the publisher description."
            />
          </div>
          <div className="admin-field">
            <label htmlFor="heroInterval">Slide duration (ms)</label>
            <input
              id="heroInterval"
              name="heroInterval"
              type="number"
              min="2000"
              step="500"
              defaultValue={publisher.heroInterval}
            />
            <span className="admin-hint">
              Time each hero image stays visible before advancing.
            </span>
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
              Wide banners, 1920 × 640 px (3:1) recommended, up to 8 MB each.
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
                          formAction={movePublisherHeroImage}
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
                          formAction={movePublisherHeroImage}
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
                          formAction={removePublisherHeroImage}
                          formNoValidate
                        >
                          Remove
                        </button>
                      </div>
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
        </div>

        <h2>Utility bar</h2>
        <p>
          The thin strip above the masthead. Add one link per line as
          <code> Label | href</code>. Use <code>#publish</code>,{" "}
          <code>authors</code>, <code>submit</code>, <code>policies</code>, or{" "}
          <code>portal</code> as shortcuts.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="utilityTagline">Tagline</label>
            <input
              id="utilityTagline"
              name="utilityTagline"
              defaultValue={publisher.utilityTagline}
              placeholder="Independent scholarly publishing"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="utilityLinks">Utility links</label>
            <textarea
              id="utilityLinks"
              name="utilityLinks"
              rows={5}
              defaultValue={textLines(
                publisher.utilityLinks,
                parseLinks,
                linksToText,
                DEFAULT_UTILITY_LINKS,
              )}
            />
          </div>
        </div>

        <h2>Publishing pathway</h2>
        <p>
          The three-step band below the hero. One step per line as
          <code> Title | copy | href</code>.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="pathwayCards">Pathway steps</label>
            <textarea
              id="pathwayCards"
              name="pathwayCards"
              rows={5}
              defaultValue={textLines(
                publisher.pathwayCards,
                parsePathways,
                pathwaysToText,
                DEFAULT_PATHWAYS,
              )}
            />
          </div>
        </div>

        <h2>Publish with us</h2>
        <p>
          Cards for authors, reviewers, and editors. One card per line as
          <code> Tag | title | copy | cta | href</code>.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <RichTextField
              name="publishIntro"
              label="Section introduction"
              rows={4}
              defaultValue={publisher.publishIntro}
              hint={DEFAULT_PUBLISH_INTRO}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="publishCards">Publishing cards</label>
            <textarea
              id="publishCards"
              name="publishCards"
              rows={6}
              defaultValue={textLines(
                publisher.publishCards,
                parsePublishCards,
                publishCardsToText,
                DEFAULT_PUBLISH_CARDS,
              )}
            />
          </div>
        </div>

        <h2>About the publisher</h2>
        <p>
          The closing section. Use <code>{"{{publisher}}"}</code> to insert the
          publisher name. Principles are one per line as
          <code> Title | copy</code>.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <RichTextField
              name="aboutIntro"
              label="About introduction"
              rows={4}
              defaultValue={publisher.aboutIntro}
              hint={DEFAULT_ABOUT_INTRO}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="principles">Principles</label>
            <textarea
              id="principles"
              name="principles"
              rows={5}
              defaultValue={textLines(
                publisher.principles,
                parsePrinciples,
                principlesToText,
                DEFAULT_PRINCIPLES,
              )}
            />
          </div>
        </div>

        <h2>Footer</h2>
        <p>
          Columns are separated by a blank line. The first line of each block is
          the column title; links follow as <code> Label | href</code>.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="footerColumns">Footer columns</label>
            <textarea
              id="footerColumns"
              name="footerColumns"
              rows={12}
              defaultValue={textLines(
                publisher.footerColumns,
                parseFooterColumns,
                footerToText,
                DEFAULT_FOOTER_COLUMNS,
              )}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="footerNote">Footer note</label>
            <input
              id="footerNote"
              name="footerNote"
              defaultValue={publisher.footerNote}
              placeholder="Research. Review. Publish."
            />
          </div>
        </div>

        <h2>Featured journal carousels</h2>
        <p>
          Create one or more journal carousels for the directory homepage. Each carousel has its own eyebrow, heading, and intro text. Select which journals appear in it. Leave all empty to use the default featured carousel.
        </p>
        <input type="hidden" name="carouselCount" value={carouselSlots.length} />
        <div style={{ display: "grid", gap: 16 }}>
          {carouselSlots.map((slot, index) => (
            <div key={index} className="admin-card" style={{ margin: 0 }}>
              <h3 style={{ marginTop: 0 }}>Carousel {index + 1}</h3>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label>Eyebrow</label>
                  <input name={`carousel_${index}_eyebrow`} defaultValue={slot.eyebrow} placeholder="Featured titles" />
                </div>
                <div className="admin-field">
                  <label>Heading</label>
                  <input name={`carousel_${index}_title`} defaultValue={slot.title} placeholder="Journals to know." />
                </div>
                <div className="admin-field full">
                  <label>Intro text</label>
                  <textarea name={`carousel_${index}_lead`} rows={2} defaultValue={slot.lead} placeholder="Short intro shown beside this carousel." />
                </div>
                <div className="admin-field full">
                  <label>Journals in this carousel</label>
                  <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                    {journals.map((j) => (
                      <label key={j.id} className="admin-check">
                        <input type="checkbox" name={`carousel_${index}_journals`} value={j.slug} defaultChecked={slot.journalSlugs.includes(j.slug)} />
                        <span>{j.shortName || j.name}</span>
                      </label>
                    ))}
                  </div>
                  <span className="admin-hint">Leave unchecked to omit this carousel (unless you select journals). The uploaded journal cover image is used automatically.</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <h2>Homepage sections</h2>
        <p>Turn optional sections on or off without deleting any content.</p>
        <div className="admin-form-grid">
          {sections.map((section) => (
            <div className="admin-field" key={section.name}>
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  name={section.name}
                  defaultChecked={toggles[section.name]}
                />
                <span>{section.label}</span>
              </label>
              <span className="admin-hint">{section.hint}</span>
            </div>
          ))}
        </div>

        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save directory homepage
          </button>
          <a
            className="admin-button secondary"
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            View directory
          </a>
        </div>
      </form>
    </>
  );
}
