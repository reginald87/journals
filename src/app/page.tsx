import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Carousel } from "@/components/directory/Carousel";
import {
  JournalDirectory,
  type DirectoryJournal,
} from "@/components/directory/JournalDirectory";
import {
  getLatestArticles,
  getPublishedJournals,
  getPublisher,
} from "@/lib/queries";
import { getJournalSiteHref } from "@/lib/site";
import "./directory.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journals",
  description:
    "Explore the scholarly journals published by Integris Scholarly Publications Limited.",
};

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
  const publisherName =
    publisher?.name ?? "Integris Scholarly Publications Limited";

  const leadHref = hrefs[0] ?? "#catalogue";
  const submitHref = journals.length ? appendPath(leadHref, "submit") : "#catalogue";
  const authorsHref = journals.length
    ? appendPath(leadHref, "authors")
    : "#catalogue";
  const policiesHref = journals.length
    ? appendPath(leadHref, "policies")
    : "#about";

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
            <span>Independent scholarly publishing</span>
            <nav aria-label="Audience navigation">
              <a href="#publish">For authors</a>
              <a href="#about">For reviewers</a>
              <a href="#publish">For editors</a>
              <a className="utility-portal" href="/login?next=/admin">
                Publisher portal
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M5 15 15 5M7 5h8v8" />
                </svg>
              </a>
            </nav>
          </div>
        </div>

        <div className="wrap masthead">
          <a className="publisher-mark" href="#top">
            <span className="publisher-seal">I</span>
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
        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">The journal network</p>
              <h1>
                Research with
                <br />
                <em>reach.</em>
              </h1>
              <p className="hero-lead">
                {publisher?.description ||
                  "Discover scholarly journals across health, science, engineering, society, and the humanities. Find the right title, read the latest work, and submit with confidence."}
              </p>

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
            <a href="#catalogue">
              <span className="pathway-number">01</span>
              <span>
                <b>Find a journal</b>
                <small>Match your work to the right editorial home.</small>
              </span>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </a>
            <a href={authorsHref}>
              <span className="pathway-number">02</span>
              <span>
                <b>Prepare your manuscript</b>
                <small>Read the journal&apos;s author guidance.</small>
              </span>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </a>
            <a href={submitHref}>
              <span className="pathway-number">03</span>
              <span>
                <b>Submit your research</b>
                <small>Use the journal&apos;s online submission form.</small>
              </span>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </a>
          </div>
        </section>

        <section className="section journal-spotlights" id="journals">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Featured titles</p>
                <h2>
                  Journals to <em>know.</em>
                </h2>
              </div>
              <div className="section-aside">
                <p>
                  Each title carries its own scope, editorial team, policies,
                  and submission route.
                </p>
                <a href="#catalogue">
                  View the full catalogue
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12M11 5l5 5-5 5" />
                  </svg>
                </a>
              </div>
            </div>

            {carouselCards.length ? (
              <Carousel label="Featured journals" className="journal-carousel">
                {carouselCards.map(({ journal, href }, index) => (
                  <a
                    className="spotlight-card"
                    href={href}
                    key={journal.id}
                    style={
                      {
                        "--journal-accent": journal.accentColor,
                      } as CSSProperties
                    }
                  >
                    <div className="spotlight-cover">
                      <span className="mini-cover">
                        <span className="mini-cover-brand">
                          Integris Scholarly Publications
                        </span>
                        <span className="mini-cover-art" aria-hidden="true">
                          <i />
                          <i />
                        </span>
                        <span
                          className="mini-cover-title"
                          dangerouslySetInnerHTML={{
                            __html:
                              journal.coverTitle ||
                              journal.shortName ||
                              journal.name,
                          }}
                        />
                        <span className="mini-cover-meta">
                          {String(index + 1).padStart(2, "0")} · Journal identity
                        </span>
                      </span>
                    </div>

                    <div className="spotlight-body">
                      <span className="spotlight-subject">
                        {journal.discipline}
                      </span>
                      <h3>{journal.shortName || journal.name}</h3>
                      <p>{journal.tagline || journal.description}</p>
                      <span className="spotlight-meta">
                        <span>
                          {journal._count.articles} article
                          {journal._count.articles === 1 ? "" : "s"}
                        </span>
                        <span>
                          {journal._count.issues} issue
                          {journal._count.issues === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="spotlight-link">
                        Explore journal
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M5 15 15 5M7 5h8v8" />
                        </svg>
                      </span>
                    </div>
                  </a>
                ))}
              </Carousel>
            ) : (
              <p className="empty-state">No journals have been published yet.</p>
            )}
          </div>
        </section>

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

        {openCalls.length ? (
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
                    <p>
                      {journal.callForPapersSummary ||
                        journal.description ||
                        journal.tagline}
                    </p>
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

        {latestArticles.length ? (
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

        <section className="publish" id="publish">
          <div className="wrap publish-grid">
            <div className="publish-intro">
              <p className="eyebrow">Work with us</p>
              <h2>
                From first draft
                <br />
                to <em>publication.</em>
              </h2>
              <p>
                The network supports authors, reviewers, and editorial teams
                through a clear, journal-led publishing process.
              </p>
              <a className="text-link" href={submitHref}>
                Start a submission
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </a>
            </div>

            <div className="publish-options">
              <a className="publish-card" href={authorsHref}>
                <span>01 / Authors</span>
                <h3>Publish your research</h3>
                <p>
                  Review the scope, author guidance, and submission requirements
                  for your chosen journal.
                </p>
                <strong>Author guidance</strong>
              </a>
              <a className="publish-card" href={policiesHref}>
                <span>02 / Reviewers</span>
                <h3>Support rigorous review</h3>
                <p>
                  Read the editorial and peer-review policies that guide
                  assessment across the network.
                </p>
                <strong>Review policies</strong>
              </a>
              <a className="publish-card" href="/login?next=/admin">
                <span>03 / Editors</span>
                <h3>Manage a journal</h3>
                <p>
                  Journal teams use the shared publisher CMS for identity,
                  public pages, navigation, and editorial information.
                </p>
                <strong>Publisher portal</strong>
              </a>
            </div>
          </div>
        </section>

        <section className="about" id="about">
          <div className="wrap about-grid">
            <div className="about-copy">
              <p className="eyebrow">Our publishing approach</p>
              <h2>
                Independent journals.
                <br />
                Shared <em>standards.</em>
              </h2>
              <p>
                {publisherName} brings together scholarly journals under one
                publishing platform while preserving the editorial identity of
                each title. Journal teams control their scope, public pages,
                navigation, and editorial information through a shared CMS.
              </p>
              <a className="text-link" href="#catalogue">
                Explore the network
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </a>
            </div>

            <div className="principles">
              <article>
                <span>01</span>
                <h3>Journal-led identity</h3>
                <p>
                  Every title has a distinct discipline, editorial team, and
                  public site, supported by one shared publishing system.
                </p>
              </article>
              <article>
                <span>02</span>
                <h3>Clear submission routes</h3>
                <p>
                  Authors can move from journal discovery to guidance and online
                  submission without losing the thread.
                </p>
              </article>
              <article>
                <span>03</span>
                <h3>Publishing transparency</h3>
                <p>
                  Scope, policies, editorial information, and publication
                  details live with each journal and remain easy to find.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <a className="publisher-mark" href="#top">
              <span className="publisher-seal">I</span>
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

          <div className="footer-column">
            <h3>Explore</h3>
            <a href="#journals">Featured journals</a>
            <a href="#subjects">Browse subjects</a>
            <a href="#catalogue">Full catalogue</a>
            {latestArticles.length ? <a href="#latest">Latest research</a> : null}
          </div>

          <div className="footer-column">
            <h3>Publish</h3>
            <a href={authorsHref}>Author guidance</a>
            <a href={submitHref}>Submit a manuscript</a>
            <a href={policiesHref}>Policies</a>
            <a href="#publish">Publishing process</a>
          </div>

          <div className="footer-column">
            <h3>Platform</h3>
            <a href="/login?next=/admin">Publisher portal</a>
            <a href="#about">About the publisher</a>
            {publisher?.contactEmail ? (
              <a href={`mailto:${publisher.contactEmail}`}>Contact</a>
            ) : null}
            {publisher?.websiteUrl ? (
              <a href={publisher.websiteUrl}>Publisher website</a>
            ) : null}
          </div>
        </div>

        <div className="wrap footer-base">
          <span>
            © {new Date().getFullYear()} {publisherName}
          </span>
          <span>Research. Review. Publish.</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </>
  );
}
