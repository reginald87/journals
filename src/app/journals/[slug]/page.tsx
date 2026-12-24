import { notFound } from "next/navigation";
import { Carousel } from "@/components/directory/Carousel";
import { JournalContents } from "@/components/journal/JournalContents";
import { JournalCover } from "@/components/journal/JournalCover";
import { ImageCarousel } from "@/components/media/ImageCarousel";
import { getJournalContext } from "@/lib/journal-context";
import { parseImageItems } from "@/lib/media";
import {
  parseExploreCards,
  parseStandards,
  parseStringList,
} from "@/lib/cms-content";
import { getCurrentIssue } from "@/lib/queries";
import { formatMoney } from "@/lib/money";
import { withBase } from "@/lib/site";

function journalLink(href: string, basePath: string, contactEmail: string | null) {
  if (!href) return basePath || "/";
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  if (href === "publisher") return "/";
  if (href === "contact") {
    return contactEmail ? `mailto:${contactEmail}` : withBase(basePath, "contact");
  }
  return withBase(basePath, href);
}

function defaultStandardHref(title: string, index: number) {
  const key = title.toLowerCase();
  if (key.includes("peer")) return "policies#peer-review";
  if (key.includes("author")) return "authors";
  if (key.includes("discover")) return "current-issue";
  if (key.includes("integrity") || key.includes("ethic")) return "policies#ethics";
  return [
    "policies#peer-review",
    "authors",
    "current-issue",
    "policies#ethics",
  ][index] || "policies";
}

export default async function JournalHomePage({
  params,
}: PageProps<"/journals/[slug]">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);

  if (!context) {
    notFound();
  }

  const { journal, basePath } = context;
  const currentIssue = await getCurrentIssue(journal.id);
  const heroImages = parseImageItems(journal.heroImages);
  const heroInterval = journal.heroInterval ?? 6000;
  const heroMetricLines = parseStringList(journal.heroMetrics);
  const heroMetrics = heroMetricLines.length
    ? heroMetricLines
    : [
        "Peer reviewed",
        journal.accessModel || "Open to global readership",
        journal.frequency || "Editorial schedule",
      ];
  const articles = currentIssue?.articles ?? [];
  const articleCount = articles.length;
  const year = new Date().getFullYear();
  const discipline = journal.discipline || "scholarly research";
  const issueLine = currentIssue
    ? `VOL. ${currentIssue.volume ?? "—"} · NO. ${currentIssue.number ?? "—"} · ${currentIssue.year}`
    : `INAUGURAL VOLUME · ${year}`;
  const heroKicker =
    journal.heroKicker || journal.tagline || "Scholarly research";
  const heroTitle =
    journal.heroTitle ||
    `Research for<br><em>${discipline.toLowerCase()}.</em>`;
  const heroSubtitle =
    journal.heroSubtitle ||
    journal.description ||
    `A journal site for original scholarship across ${discipline.toLowerCase()}. Discover the journal's scope, submission guidance, editorial information, and published research.`;

  const facts = [
    { label: "Publisher", value: journal.publisher.name },
    ...(journal.issn ? [{ label: "ISSN", value: journal.issn }] : []),
    ...(journal.eissn ? [{ label: "eISSN", value: journal.eissn }] : []),
    ...(journal.frequency ? [{ label: "Frequency", value: journal.frequency }] : []),
    ...(journal.accessModel ? [{ label: "Access", value: journal.accessModel }] : []),
    ...(journal.peerReviewModel ? [{ label: "Peer review", value: journal.peerReviewModel }] : []),
    ...(journal.reviewTimeline ? [{ label: "Review timeline", value: journal.reviewTimeline }] : []),
    { label: "APC", value: journal.apcAmount != null ? formatMoney(journal.apcAmount, journal.apcCurrency) : "No APC listed" },
    ...(journal.indexingNote ? [{ label: "Indexing / identifiers", value: journal.indexingNote }] : []),
  ];

  const explore = parseExploreCards(journal.exploreCards).map(
    (card, index) => ({
      index: String(index + 1).padStart(2, "0"),
      tag: card.tag,
      title: card.title,
      copy: card.copy,
      href: journalLink(card.href, basePath, journal.contactEmail),
    }),
  );

  const standards = parseStandards(journal.standards).map((item, index) => ({
    ...item,
    href: journalLink(
      item.href || defaultStandardHref(item.title, index),
      basePath,
      journal.contactEmail,
    ),
  }));

  const activeCall =
    journal.callForPapersActive &&
    Boolean(journal.callForPapersTitle || journal.callForPapersSummary);
  const callDeadline = journal.callForPapersDeadline
    ? new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
        journal.callForPapersDeadline,
      )
    : null;

  return (
    <main>
      <section className="hero-band">
        <div className="container home-hero">
          <div className="hero-copy" data-reveal>
            <div className="hero-kicker">
              <span className="status-dot" />
              <span>{heroKicker}</span>
            </div>
            <h1 dangerouslySetInnerHTML={{ __html: heroTitle }} />
            <p className="hero-subtitle">{heroSubtitle}</p>
            <div className="hero-actions">
              <a className="button-light" href={withBase(basePath, "submit")}>
                Submit your manuscript
              </a>
              <a className="link-quiet" href={withBase(basePath, "current-issue")}>
                Explore current issue
              </a>
            </div>
            {heroMetrics.length ? (
              <div className="hero-metrics">
                {heroMetrics.map((metric, index) => (
                  <span key={`${metric}-${index}`}>{metric}</span>
                ))}
              </div>
            ) : null}
            <div className="hero-note">
              <span className="status-dot" />
              <span>Current issue</span>
              <b>{issueLine}</b>
            </div>
          </div>
          <div className="hero-visual" data-reveal>
            {heroImages.length ? (
              <ImageCarousel
                images={heroImages}
                label={`${journal.shortName || journal.name} highlights`}
                className="journal-hero-carousel"
                interval={heroInterval}
              />
            ) : (
              <JournalCover
                journal={journal}
                index={journal.sortOrder || 1}
                issueLabel={issueLine}
              />
            )}
          </div>
        </div>

        <div className="container colophon" data-reveal>
          {facts.map((fact) => (
            <div className="colophon-item" key={fact.label}>
              <span>{fact.label}</span>
              <b>{fact.value}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="container contents-section" data-reveal>
        <header className="section-head">
          <span className="section-num">01</span>
          <div className="section-heading">
            <span className="eyebrow">In this issue</span>
            <h2>{currentIssue?.title || "The current issue"}</h2>
          </div>
          <a
            className="section-link"
            href={withBase(basePath, "current-issue")}
          >
            All issues
          </a>
        </header>

        <div className="contents-grid">
          <div className="contents-main">
            <div className="contents-issue-line">
              <span>{issueLine}</span>
              <span>
                {articleCount
                  ? `${articleCount} article${articleCount === 1 ? "" : "s"}`
                  : "Forthcoming"}
              </span>
            </div>
            {articleCount ? (
              <JournalContents
                articles={articles.slice(0, 6)}
                basePath={basePath}
              />
            ) : (
              <div className="contents-empty">
                <b>The first issue is taking shape.</b>
                <p>
                  Published articles will be indexed here as soon as the
                  editorial board releases the current volume.
                </p>
              </div>
            )}
          </div>

          <aside className="contents-aside">
            <span className="eyebrow">Editor&apos;s note</span>
            <p>
              {currentIssue?.description ||
                journal.description ||
                "The current issue's introduction will appear here once the editorial team has prepared it."}
            </p>
            <a
              className="arrow-link"
              href={withBase(basePath, "current-issue")}
            >
              Read the issue
            </a>

            <div className="journal-trust">
              <span className="eyebrow">Publishing transparency</span>
              <dl>
                <div><dt>Publisher</dt><dd>{journal.publisher.name}</dd></div>
                <div><dt>ISSN</dt><dd>{journal.issn || "To be assigned"}</dd></div>
                {journal.eissn ? <div><dt>eISSN</dt><dd>{journal.eissn}</dd></div> : null}
                <div><dt>Peer review</dt><dd>{journal.peerReviewModel || "See journal policies"}</dd></div>
                {journal.reviewTimeline ? <div><dt>Timeline</dt><dd>{journal.reviewTimeline}</dd></div> : null}
                <div><dt>Access</dt><dd>{journal.accessModel || "To be confirmed"}</dd></div>
                <div><dt>APC</dt><dd>{journal.apcAmount != null ? formatMoney(journal.apcAmount, journal.apcCurrency) : "No APC listed"}</dd></div>
                {journal.indexingNote ? <div><dt>Indexing</dt><dd>{journal.indexingNote}</dd></div> : null}
              </dl>
              <p className="journal-trust-links">
                <a href={withBase(basePath, "policies")}>Ethics &amp; policies</a>
                <a href={withBase(basePath, "authors")}>Author guidelines</a>
                {journal.contactEmail ? <a href={`mailto:${journal.contactEmail}`}>Editorial contact</a> : <a href={withBase(basePath, "contact")}>Contact</a>}
              </p>
            </div>
          </aside>
        </div>
      </section>

      <section className="statement-band" data-reveal>
        <div className="container statement-grid">
          <div className="statement-figure">
            <span className="statement-mark" aria-hidden="true">
              &ldquo;
            </span>
            <span className="mono">Aims &amp; scope</span>
          </div>
          <div className="statement-copy">
            <h2>A considered home for {discipline.toLowerCase()}.</h2>
            <p className="lead">
              {journal.description ||
                "The journal's purpose, readership, and editorial approach belong here. Add the approved journal introduction and aims through the publisher CMS."}
            </p>
            <a className="arrow-link" href={withBase(basePath, "scope")}>
              Read aims &amp; scope
            </a>
          </div>
        </div>
      </section>

      <section className="container home-links" data-reveal>
        <header className="section-head slim">
          <span className="section-num">02</span>
          <div className="section-heading">
            <span className="eyebrow">Explore the journal</span>
            <h2>Everything you need</h2>
          </div>
        </header>

        <div className="link-grid">
          {explore.map((item) => (
            <a className="link-card" href={item.href} key={item.tag}>
              <span>
                {item.index} / {item.tag}
              </span>
              <b>{item.title}</b>
              <p>{item.copy}</p>
              <em>↗</em>
            </a>
          ))}
        </div>

        <div className="standards-strip">
          {standards.map((item) => (
            <a className="standard-item" href={item.href} key={item.title}>
              <b>{item.title}</b>
              <p>{item.copy}</p>
              <span className="standard-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      {articles.length > 0 ? (
        <section className="container journal-carousel-section" data-reveal>
          <header className="section-head slim">
            <span className="section-num">03</span>
            <div className="section-heading">
              <span className="eyebrow">Latest research</span>
              <h2>Articles from this issue</h2>
            </div>
            <a className="section-link" href={withBase(basePath, "current-issue")}>
              View issue
            </a>
          </header>
          <Carousel label="Latest articles" className="journal-article-carousel">
            {articles.slice(0, 8).map((article, index) => (
              <a
                key={article.id}
                className="journal-article-slide"
                href={withBase(basePath, `articles/${article.id}`)}
              >
                <div className="journal-article-slide-top">
                  <span>{article.section?.name || "Research article"}</span>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </div>
                <h3>{article.title}</h3>
                <p>
                  {article.authors.length
                    ? article.authors.map((author) => author.name).join(", ")
                    : "Authors to be added"}
                </p>
                <span className="journal-article-slide-link">Read article ↗</span>
              </a>
            ))}
          </Carousel>
        </section>
      ) : null}

      <section className={`submit-strip${activeCall ? " has-call" : ""}`}>
        <div className="container strip-inner">
          <div>
            <span className="eyebrow">
              <i /> {activeCall ? "Open call" : "Call for papers"}
            </span>
            <h2>
              {activeCall
                ? journal.callForPapersTitle || "Call for papers"
                : "Have research to share?"}
            </h2>
            <p>
              {activeCall
                ? journal.callForPapersSummary ||
                  "Read the submission requirements and current call details."
                : "Read the submission requirements and current call details."}
            </p>
            {activeCall && callDeadline ? (
              <p className="strip-deadline">
                Submission deadline <b>{callDeadline}</b>
              </p>
            ) : null}
          </div>
          <a
            className="button-dark"
            href={withBase(basePath, "call-for-papers")}
          >
            {activeCall ? "View the call" : "View call for papers"}
          </a>
        </div>
      </section>
    </main>
  );
}
