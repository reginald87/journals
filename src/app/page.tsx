import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Carousel } from "@/components/directory/Carousel";
import { RichContent } from "@/components/RichContent";
import {
  JournalDirectory,
  type DirectoryJournal,
} from "@/components/directory/JournalDirectory";
import { ImageCarousel } from "@/components/media/ImageCarousel";
import { mediaHref, parseImageItems } from "@/lib/media";
import {
  DEFAULT_ABOUT_INTRO,
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_FOOTER_NOTE,
  DEFAULT_PRINCIPLES,
  DEFAULT_PUBLISH_CARDS,
  DEFAULT_PUBLISH_INTRO,
  DEFAULT_PATHWAYS,
  DEFAULT_UTILITY_LINKS,
  DEFAULT_UTILITY_TAGLINE,
  parseFooterColumns,
  parseLinks,
  parsePathways,
  parsePrinciples,
  parsePublishCards,
  resolveDirectoryHref,
  parseDirectoryCarousels,
} from "@/lib/cms-content";
import {
  getLatestArticles,
  getPublishedJournals,
  getPublisher,
} from "@/lib/queries";
import { getJournalSiteHref } from "@/lib/site";
import "./directory.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const publisher = await getPublisher();
  const title = publisher?.seoTitle || "Journals";
  const description =
    publisher?.seoDescription ||
    "Explore the scholarly journals published by Integris Scholarly Publications Limited.";
  const image = mediaHref(publisher?.ogImage);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: "/",
      type: "website",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

function appendPath(href: string, path: string) {
  return `${href.replace(/\/$/, "")}/${path}`;
}

function formatDate(value: Date | null) {
  if (!value) return "Forthcoming";
  return value.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function PublisherDirectoryPage({
  searchParams,
}: PageProps<"/">) {
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";

  const [publisher, journals, latestArticles] = await Promise.all([
    getPublisher(),
    getPublishedJournals(),
    getLatestArticles(),
  ]);

  const hrefs = await Promise.all(
    journals.map((journal) => getJournalSiteHref(journal)),
  );
  const journalCards = journals.map((journal, index) => ({
    journal,
    href: hrefs[index],
  }));
  const featuredCards = journalCards.filter(({ journal }) => journal.isFeatured);
  const carouselCards = featuredCards.length ? featuredCards : journalCards;
  const journalCount = journals.length;
  const articleCount = journals.reduce((sum, journal) => sum + journal._count.articles, 0);
  const publisherName =
     publisher?.name ?? "Integris Scholarly Publications Limited";
  const heroImages = parseImageItems(publisher?.heroImages);
  const heroInterval = publisher?.heroInterval ?? 6000;
  const heroKicker = publisher?.heroKicker || "The journal network";
  const heroLead =
    publisher?.heroLead ||
    publisher?.description ||
    "Discover scholarly journals across health, science, engineering, society, and the humanities. Find the right title, read the latest work, and submit with confidence.";
  const showFeatured = publisher?.showFeatured ?? true;
  const showSubjects = publisher?.showSubjects ?? true;
  const showCatalogue = publisher?.showCatalogue ?? true;
  const showLatest = publisher?.showLatest ?? true;
  const showOpenCalls = publisher?.showOpenCalls ?? true;
  const showPublish = publisher?.showPublish ?? true;
  const showAbout = publisher?.showAbout ?? true;

  const configuredCarousels = showFeatured
    ? parseDirectoryCarousels((publisher as { featuredCarousels?: string } | null)?.featuredCarousels)
    : [];
  const featuredBlocks = configuredCarousels.length
    ? configuredCarousels
        .map((cfg, index) => ({
          key: String(index),
          eyebrow: cfg.eyebrow || "Featured titles",
          title: cfg.title || "Journals to know.",
          lead: cfg.lead || "Each title carries its own scope, editorial team, policies, and submission route.",
          cards: (cfg.journalSlugs.length
            ? cfg.journalSlugs.map((slug) => journalCards.find((card) => card.journal.slug === slug)).filter((card): card is (typeof journalCards)[number] => Boolean(card))
            : carouselCards),
        }))
        .filter((block) => block.cards.length > 0)
    : [{ key: "default", eyebrow: "Featured titles", title: "Journals to <em>know.</em>", lead: "Each title carries its own scope, editorial team, policies, and submission route.", cards: carouselCards }];

  const leadHref = hrefs[0] ?? "#catalogue";
  const submitHref = journals.length ? appendPath(leadHref, "submit") : "#catalogue";
  const authorsHref = journals.length
    ? appendPath(leadHref, "authors")
    : "#catalogue";
  const policiesHref = journals.length
    ? appendPath(leadHref, "policies")
    : "#about";
  const hrefTargets: Record<string, string> = {
    catalogue: "#catalogue",
    authors: authorsHref,
    submit: submitHref,
    policies: policiesHref,
    about: "#about",
    publish: "#publish",
    latest: "#latest",
    journals: "#journals",
    subjects: "#subjects",
    portal: "/login?next=/admin",
  };
  const utilityTagline =
    publisher?.utilityTagline || DEFAULT_UTILITY_TAGLINE;
  const utilityLinks = parseLinks(publisher?.utilityLinks, DEFAULT_UTILITY_LINKS);
  const pathwayCards = parsePathways(publisher?.pathwayCards, DEFAULT_PATHWAYS);
  const publishIntro = publisher?.publishIntro || DEFAULT_PUBLISH_INTRO;
  const publishCards = parsePublishCards(
    publisher?.publishCards,
    DEFAULT_PUBLISH_CARDS,
  );
  const aboutIntro = (
    publisher?.aboutIntro || DEFAULT_ABOUT_INTRO
  ).replaceAll("{{publisher}}", publisherName);
  const principles = parsePrinciples(publisher?.principles, DEFAULT_PRINCIPLES);
  const footerColumns = parseFooterColumns(
    publisher?.footerColumns,
    DEFAULT_FOOTER_COLUMNS,
  );
  const footerNote = publisher?.footerNote || DEFAULT_FOOTER_NOTE;
  const displayFooterColumns = footerColumns.map((column, index) =>
    index === footerColumns.length - 1
      ? {
          ...column,
          links: [
            ...column.links,
            ...(publisher?.contactEmail
              ? [
                  {
                    label: "Contact",
                    href: "/contact",
                  },
                ]
              : []),
            ...(publisher?.websiteUrl
              ? [
                  {
                    label: "Publisher website",
                    href: publisher.websiteUrl,
                  },
                ]
              : []),
          ],
        }
      : column,
  );

  const totalArticles = journals.reduce(
    (total, journal) => total + journal._count.articles,
    0,
  );
  const totalIssues = journals.reduce(
    (total, journal) => total + journal._count.issues,
    0,
  );
  const disciplines = [...new Set(journals.map((journal) => journal.discipline))];

  const directoryJournals: DirectoryJournal[] = journals.map((journal, index) => ({
    id: journal.id,
    name: journal.name,
    shortName: journal.shortName,
    coverTitle: journal.coverTitle,
    discipline: journal.discipline,
    description: journal.description,
    tagline: journal.tagline,
    href: hrefs[index],
    accentColor: journal.accentColor,
    coverUrl: journal.coverUrl,
    articleCount: journal._count.articles,
    issueCount: journal._count.issues,
    apcAmount: journal.apcAmount,
    apcCurrency: journal.apcCurrency,
    callForPapersActive: journal.callForPapersActive,
  }));

  const openCalls = journals
    .map((journal, index) => ({ journal, href: hrefs[index] }))
    .filter(
      ({ journal }) =>
        journal.callForPapersActive &&
        Boolean(journal.callForPapersTitle || journal.callForPapersSummary),
    );

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <header className="site-header" id="top">
        <div className="utility-bar">
          <div className="wrap utility-inner">
            <span>{utilityTagline}</span>
            <nav aria-label="Audience navigation">
              {utilityLinks.map((link) => {
                const href = resolveDirectoryHref(link.href, hrefTargets);
                const portal = href.startsWith("/login");
                return (
                  <a
                    className={portal ? "utility-portal" : undefined}
                    href={href}
                    key={`${link.label}-${link.href}`}
                  >
                    {link.label}
                    {portal ? (
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M5 15 15 5M7 5h8v8" />
                      </svg>
                    ) : null}
                  </a>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="wrap masthead">
          <a className="publisher-mark" href="#top">
            {publisher?.logoUrl ? (
              <img
                className="publisher-seal publisher-seal-logo"
                src={mediaHref(publisher.logoUrl) ?? ""}
                alt=""
              />
            ) : (
              <span className="publisher-seal">I</span>
            )}
            <span className="publisher-wordmark">
              <b>Integris Scholarly</b>
              <small>Publications Limited</small>
            </span>
          </a>

          <nav className="main-nav" aria-label="Main navigation">
            <a href="#journals">Journals</a>
            <a href="#subjects">Subjects</a>
            <a href="#publish">Publish</a>
            <a href="#about">About</a>
            <a href="/contact">Contact</a>
          </nav>

          <a className="masthead-cta" href="#catalogue">
            Browse journals
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h12M11 5l5 5-5 5" />
            </svg>
          </a>
        </div>
      </header>

      <main id="main">
        {heroImages.length ? (
          <section className="directory-hero-band" aria-label="Publisher highlights">
            <ImageCarousel
              images={heroImages}
              label="Publisher highlights"
              className="directory-hero-carousel"
              interval={heroInterval}
            />
          </section>
        ) : null}

        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">{heroKicker}</p>
              <h1>
                {publisher?.heroTitle ? (
                  publisher.heroTitle
                ) : (
                  <>
                    Research with
                    <br />
                    <em>reach.</em>
                  </>
                )}
              </h1>
              <RichContent className="hero-lead" html={heroLead} />

              <form
                className="hero-search"
                action="/#catalogue"
                method="get"
                role="search"
              >
                <label>
                  <span className="sr-only">Search journals</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="m16 16 4 4" />
                  </svg>
                  <input
                    name="q"
                    defaultValue={initialQuery}
                    placeholder="Search journals, subjects or keywords"
                    type="search"
                  />
                </label>
                <button type="submit">Find a journal</button>
              </form>

              <div className="hero-links">
                <a href="#catalogue">
                  Browse all journals
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12M11 5l5 5-5 5" />
                  </svg>
                </a>
                <a href={submitHref}>
                  Submit your manuscript
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M5 15 15 5M7 5h8v8" />
                  </svg>
                </a>
                <a href="/contact">
                  Contact us
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M5 15 15 5M7 5h8v8" />
                  </svg>
                </a>
              </div>

              <div className="hero-trust" aria-label="Publishing transparency">
                <span><b>{publisher?.name || "Integris Scholarly Publications"}</b> publisher</span>
                <span>{journalCount} journal{journalCount === 1 ? "" : "s"}</span>
                <span>{articleCount} published article{articleCount === 1 ? "" : "s"}</span>
                {publisher?.contactEmail ? <a href={`mailto:${publisher.contactEmail}`}>{publisher.contactEmail}</a> : <a href="/contact">Contact publisher</a>}
              </div>
            </div>

            <aside className="hero-panel" aria-label="Network overview">
              <div className="hero-panel-head">
                <span>Network at a glance</span>
                <span>Live catalogue</span>
              </div>
              <dl className="hero-stats">
                <div>
                  <dt>Journals</dt>
                  <dd>{String(journals.length).padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Subjects</dt>
                  <dd>{String(disciplines.length).padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Published articles</dt>
                  <dd>{String(totalArticles).padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Issues</dt>
                  <dd>{String(totalIssues).padStart(2, "0")}</dd>
                </div>
              </dl>
              <div className="hero-panel-foot">
                <p>
                  One publisher. Distinct editorial identities. A shared
                  platform for discovery and submission.
                </p>
                <a href="#about">Our publishing approach</a>
              </div>
            </aside>
          </div>
        </section>

        <section className="pathways" aria-label="Publishing pathway">
          <div className="wrap pathway-grid">
            {pathwayCards.map((card, index) => (
              <a
                href={resolveDirectoryHref(card.href, hrefTargets)}
                key={`${card.title}-${index}`}
              >
                <span className="pathway-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>
                  <b>{card.title}</b>
                  <small>{card.copy}</small>
                </span>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </a>
            ))}
          </div>
        </section>

        {showFeatured ? (
        <section className="section journal-spotlights" id="journals">
          <div className="wrap" style={{ display: "grid", gap: 56 }}>
            {featuredBlocks.map((block, blockIndex) => (
              <div key={block.key} style={{ display: "grid", gap: 0 }}>
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">{block.eyebrow}</p>
                    <h2 dangerouslySetInnerHTML={{ __html: block.title }} />
                  </div>
                  <div className="section-aside">
                    <p>{block.lead}</p>
                    {blockIndex === 0 ? (
                      <a href="#catalogue">
                        View the full catalogue
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10h12M11 5l5 5-5 5" />
                        </svg>
                      </a>
                    ) : null}
                  </div>
                </div>

                {block.cards.length ? (
                  <Carousel label={block.title.replace(/<[^>]+>/g, "") || "Featured journals"} className="journal-carousel">
                    {block.cards.map(({ journal, href }, index) => (
                      <a
                        className="spotlight-card"
                        href={href}
                        key={`${block.key}-${journal.id}`}
                        style={{ "--journal-accent": journal.accentColor } as CSSProperties}
                      >
                        <div className={`spotlight-cover${journal.coverUrl ? " has-photo" : ""}`}>
                          {journal.coverUrl ? (
                            <img
                              className="spotlight-cover-photo"
                              src={mediaHref(journal.coverUrl) ?? ""}
                              alt={`${journal.shortName || journal.name} cover`}
                            />
                          ) : (
                            <span className="mini-cover">
                              <span className="mini-cover-brand">Integris Scholarly Publications</span>
                              <span className="mini-cover-art" aria-hidden="true"><i /><i /></span>
                              <span className="mini-cover-title" dangerouslySetInnerHTML={{ __html: journal.coverTitle || journal.shortName || journal.name }} />
                              <span className="mini-cover-meta">{String(index + 1).padStart(2, "0")} Journal identity</span>
                            </span>
                          )}
                        </div>

                        <div className="spotlight-body">
                          <span className="spotlight-subject">{journal.discipline}</span>
                          <h3>{journal.shortName || journal.name}</h3>
                          <p>{journal.tagline || journal.description}</p>
                          <span className="spotlight-meta">
                            <span>{journal._count.articles} article{journal._count.articles === 1 ? "" : "s"}</span>
                            <span>{journal._count.issues} issue{journal._count.issues === 1 ? "" : "s"}</span>
                          </span>
                          <span className="spotlight-link">
                            Explore journal
                            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15 15 5M7 5h8v8" /></svg>
                          </span>
                        </div>
                      </a>
                    ))}
                  </Carousel>
                ) : (
                  <p className="empty-state">No journals selected for this carousel.</p>
                )}
              </div>
            ))}
          </div>
        </section>
        ) : null}

        {showSubjects ? (
        <section className="section subjects" id="subjects">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Browse by subject</p>
                <h2>
                  A home for every <em>discipline.</em>
                </h2>
              </div>
              <div className="section-aside">
                <p>
                  Start with your field, then open the journal for scope,
                  policies, editorial information, and submission details.
                </p>
              </div>
            </div>

            <div className="subject-grid">
              {journals.map((journal, index) => (
                <a
                  className="subject-card"
                  href={hrefs[index]}
                  key={journal.id}
                  style={
                    {
                      "--journal-accent": journal.accentColor,
                    } as CSSProperties
                  }
                >
                  <span className="subject-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3>{journal.discipline}</h3>
                  <p>{journal.shortName || journal.name}</p>
                  <span className="subject-link">
                    Open journal
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M5 15 15 5M7 5h8v8" />
                    </svg>
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
        ) : null}

        {showOpenCalls && openCalls.length ? (
          <section className="section call-band" id="calls">
            <div className="wrap">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Open calls</p>
                  <h2>
                    Calls for <em>papers.</em>
                  </h2>
                </div>
                <div className="section-aside">
                  <p>
                    Journals across the network are inviting submissions to
                    themed collections and general issues.
                  </p>
                </div>
              </div>

              <div className="call-grid">
                {openCalls.map(({ journal, href }) => (
                  <a
                    className="call-card"
                    href={appendPath(href, "call-for-papers")}
                    key={journal.id}
                    style={
                      {
                        "--journal-accent": journal.accentColor,
                      } as CSSProperties
                    }
                  >
                    <span className="call-card-subject">
                      {journal.discipline}
                    </span>
                    <h3>
                      {journal.callForPapersTitle ||
                        `${journal.shortName || journal.name} call for papers`}
                    </h3>
                    <RichContent
                      html={
                        journal.callForPapersSummary ||
                        journal.description ||
                        journal.tagline
                      }
                    />
                    <span className="call-card-foot">
                      <span>
                        {journal.callForPapersDeadline
                          ? `Deadline ${formatDate(journal.callForPapersDeadline)}`
                          : "Rolling submissions"}
                      </span>
                      <span className="call-card-link">
                        View call
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M5 15 15 5M7 5h8v8" />
                        </svg>
                      </span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {showCatalogue ? (
        <section className="section catalogue" id="catalogue">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Full catalogue</p>
                <h2>
                  Find your <em>journal.</em>
                </h2>
              </div>
              <div className="section-aside">
                <p>
                  Search the network by title, subject, or research interest.
                  Every published journal is listed here.
                </p>
              </div>
            </div>

            <JournalDirectory
              journals={directoryJournals}
              initialQuery={initialQuery}
            />
          </div>
        </section>
        ) : null}

        {showLatest && latestArticles.length ? (
          <section className="section latest" id="latest">
            <div className="wrap">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Published across the network</p>
                  <h2>
                    Latest <em>research.</em>
                  </h2>
                </div>
                <div className="section-aside">
                  <p>
                    Recent articles from participating journals. Open an article
                    to read its abstract, authors, and publication details.
                  </p>
                </div>
              </div>

              <Carousel label="Latest research" className="article-carousel">
                {latestArticles.map((article) => (
                  <a
                    className="article-card"
                    href={`/journals/${article.journal.slug}/articles/${article.id}`}
                    key={article.id}
                  >
                    <span className="article-top">
                      <span>{article.journal.shortName}</span>
                      <span>{formatDate(article.publishedAt)}</span>
                    </span>
                    <h3>{article.title}</h3>
                    <p className="article-authors">
                      {article.authors.length
                        ? article.authors
                            .map((author) => author.name)
                            .join(" · ")
                        : "Authors to be added"}
                    </p>
                    <span className="article-issue">
                      {article.issue
                        ? [
                            article.issue.volume
                              ? `Vol. ${article.issue.volume}`
                              : null,
                            article.issue.number
                              ? `No. ${article.issue.number}`
                              : null,
                            article.issue.year,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Latest research"}
                    </span>
                    <span className="article-link">
                      Read article
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M5 15 15 5M7 5h8v8" />
                      </svg>
                    </span>
                  </a>
                ))}
              </Carousel>
            </div>
          </section>
        ) : null}

        {showPublish ? (
        <section className="publish" id="publish">
          <div className="wrap publish-grid">
            <div className="publish-intro">
              <p className="eyebrow">Work with us</p>
              <h2>
                From first draft
                <br />
                to <em>publication.</em>
              </h2>
              <RichContent html={publishIntro} />
              <a className="text-link" href={submitHref}>
                Start a submission
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </a>
            </div>

            <div className="publish-options">
              {publishCards.map((card, index) => (
                <a
                  className="publish-card"
                  href={resolveDirectoryHref(card.href, hrefTargets)}
                  key={`${card.title}-${index}`}
                >
                  <span>{card.tag}</span>
                  <h3>{card.title}</h3>
                  <p>{card.copy}</p>
                  <strong>{card.cta}</strong>
                </a>
              ))}
            </div>
          </div>
        </section>
        ) : null}

        {showAbout ? (
        <section className="about" id="about">
          <div className="wrap about-grid">
            <div className="about-copy">
              <p className="eyebrow">Our publishing approach</p>
              <h2>
                Independent journals.
                <br />
                Shared <em>standards.</em>
              </h2>
              <RichContent html={aboutIntro} />
              <a className="text-link" href="#catalogue">
                Explore the network
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </a>
            </div>

            <div className="principles">
              {principles.map((principle, index) => (
                <article key={`${principle.title}-${index}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{principle.title}</h3>
                  <p>{principle.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        ) : null}
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <a className="publisher-mark" href="#top">
              {publisher?.logoUrl ? (
                <img
                  className="publisher-seal publisher-seal-logo"
                  src={mediaHref(publisher.logoUrl) ?? ""}
                  alt=""
                />
              ) : (
                <span className="publisher-seal">I</span>
              )}
              <span className="publisher-wordmark">
                <b>Integris Scholarly</b>
                <small>Publications Limited</small>
              </span>
            </a>
            <p>
              A network of scholarly journals spanning health, science,
              engineering, society, and the humanities.
            </p>
          </div>

          {displayFooterColumns.map((column, index) => (
            <div className="footer-column" key={`${column.title}-${index}`}>
              <h3>{column.title}</h3>
              {column.links.map((link, linkIndex) => (
                <a
                  href={resolveDirectoryHref(link.href, hrefTargets)}
                  key={`${link.label}-${linkIndex}`}
                >
                  {link.label}
                </a>
              ))}
            </div>
          ))}
        </div>

        <div className="wrap footer-base">
          <span>
            c {new Date().getFullYear()} {publisherName}
          </span>
          <span>{footerNote}</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </>
  );
}
