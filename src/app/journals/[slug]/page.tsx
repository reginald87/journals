import { notFound } from "next/navigation";
import { Carousel } from "@/components/directory/Carousel";
import { JournalContents } from "@/components/journal/JournalContents";
import { JournalCover } from "@/components/journal/JournalCover";
import { getJournalContext } from "@/lib/journal-context";
import { getCurrentIssue } from "@/lib/queries";
import { withBase } from "@/lib/site";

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
    { label: "ISSN", value: journal.issn || "To be assigned" },
    { label: "Frequency", value: journal.frequency || "To be confirmed" },
    { label: "Access", value: journal.accessModel || "To be confirmed" },
  ];

  const explore = [
    {
      index: "01",
      tag: "Scope",
      title: "Aims & scope",
      copy: "Subject areas, article types, and readership.",
      href: withBase(basePath, "scope"),
    },
    {
      index: "02",
      tag: "Editors",
      title: "Editorial board",
      copy: "Meet the editors and advisory team.",
      href: withBase(basePath, "editorial-board"),
    },
    {
      index: "03",
      tag: "Authors",
      title: "Prepare your paper",
      copy: "Guidelines, formatting, and required files.",
      href: withBase(basePath, "authors"),
    },
    {
      index: "04",
      tag: "Policies",
      title: "Publishing standards",
      copy: "Peer review, ethics, licensing, and more.",
      href: withBase(basePath, "policies"),
    },
  ];

  const standards = [
    { title: "Peer-reviewed", copy: "Editorial review designed to support quality and rigor." },
    { title: "Author-focused", copy: "Clear guidance from submission through publication decisions." },
    { title: "Discoverable", copy: "Structured issues, article pages, and archive access." },
    { title: "Integrity-led", copy: "Publishing policies that protect research standards." },
  ];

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
            <div className="hero-metrics">
              <span>Peer reviewed</span>
              <span>{journal.accessModel || "Open to global readership"}</span>
              <span>{journal.frequency || "Editorial schedule"}</span>
            </div>
            <div className="hero-note">
              <span className="status-dot" />
              <span>Current issue</span>
              <b>{issueLine}</b>
            </div>
          </div>
          <div className="hero-visual" data-reveal>
            <JournalCover
              journal={journal}
              index={journal.sortOrder || 1}
              issueLabel={issueLine}
            />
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
            <div className="standard-item" key={item.title}>
              <b>{item.title}</b>
              <p>{item.copy}</p>
            </div>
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
