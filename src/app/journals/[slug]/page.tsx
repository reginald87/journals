import { notFound } from "next/navigation";
import { ArticleList } from "@/components/journal/ArticleList";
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
  const discipline = journal.discipline || "scholarly research";
  const heroTitle =
    journal.heroTitle ||
    `Research for<br><em>${discipline.toLowerCase()}.</em>`;
  const heroSubtitle =
    journal.heroSubtitle ||
    journal.description ||
    `A journal site for original scholarship across ${discipline.toLowerCase()}. Discover the journal's scope, submission guidance, editorial information, and published research.`;

  return (
    <main>
      <section className="hero-band">
        <div className="container home-hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <i /> {journal.tagline || "SCHOLARLY RESEARCH"}
            </div>
            <h1 dangerouslySetInnerHTML={{ __html: heroTitle }} />
            <p>{heroSubtitle}</p>
            <div className="hero-actions">
              <a className="button-light" href={withBase(basePath, "submit")}>
                Submit your manuscript&nbsp; ↗
              </a>
              <a className="link-quiet" href={withBase(basePath, "authors")}>
                Read author guidelines&nbsp; →
              </a>
            </div>
            <div className="hero-note">
              <span className="status-dot" />
              <span>Submission information</span>
              <b>
                {journal.submissionEmail
                  ? journal.submissionEmail.toUpperCase()
                  : "EDITOR SETUP REQUIRED"}
              </b>
            </div>
          </div>
          <JournalCover journal={journal} index={journal.sortOrder || 1} />
        </div>
      </section>

      <section className="ticker">
        <div className="container ticker-inner">
          <span>THE JOURNAL</span>
          <b>{(journal.discipline || "RESEARCH").toUpperCase()}</b>
          <span>{journal.publisher.name.toUpperCase()}</span>
        </div>
      </section>

      <section className="container callout-section">
        <div className="section-overline">
          <span>01 — JOURNAL OVERVIEW</span>
          <span>WELCOME</span>
        </div>
        <div className="callout-grid">
          <div>
            <h2>
              A considered home
              <br />
              for {discipline.toLowerCase()} research.
            </h2>
            <p className="lead">
              {journal.description ||
                "The journal's purpose, readership, and editorial approach belong here. Add the approved journal introduction and aims through the publisher CMS."}
            </p>
            <a className="arrow-link" href={withBase(basePath, "about")}>
              Discover the journal <span>↗</span>
            </a>
          </div>
          <aside className="notice-card">
            <span className="notice-label">JOURNAL PROFILE</span>
            <div className="notice-rule" />
            <dl>
              <div>
                <dt>Publisher</dt>
                <dd>{journal.publisher.name}</dd>
              </div>
              <div>
                <dt>ISSN</dt>
                <dd>{journal.issn || "Editor to add"}</dd>
              </div>
              <div>
                <dt>Frequency</dt>
                <dd>{journal.frequency || "Editor to confirm"}</dd>
              </div>
              <div>
                <dt>Access</dt>
                <dd>{journal.accessModel || "Editor to confirm"}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      <section className="latest-band">
        <div className="container latest-grid">
          <div>
            <div className="eyebrow light">
              <i /> LATEST FROM THE JOURNAL
            </div>
            <h2>
              Research, in its
              <br />
              <em>current form.</em>
            </h2>
            <p>
              {currentIssue
                ? currentIssue.description ||
                  "Browse the newest published issue and its articles."
                : "Once an issue is published, its introduction and featured articles will appear here."}
            </p>
            <a
              className="button-light"
              href={withBase(basePath, "current-issue")}
            >
              Explore current issue&nbsp; ↗
            </a>
          </div>
          <div className="latest-paper">
            <div className="paper-top">
              <span>
                {currentIssue ? "CURRENT ISSUE" : "EDITOR SETUP REQUIRED"}
              </span>
              <span>
                {currentIssue
                  ? `VOL. ${currentIssue.volume ?? "—"} / ISSUE ${currentIssue.number ?? "—"}`
                  : "VOL. — / ISSUE —"}
              </span>
            </div>
            <div className="paper-lines">
              <i />
              <i />
              <i />
            </div>
            <div className="paper-title">
              {currentIssue?.title || (
                <>
                  Current issue
                  <br />
                  cover &amp; article preview
                </>
              )}
            </div>
            <div className="paper-foot">
              {currentIssue
                ? `${articles.length} PUBLISHED ARTICLE${articles.length === 1 ? "" : "S"}`
                : "COVER ART TO BE ADDED BY EDITOR"}
            </div>
          </div>
        </div>
      </section>

      {articles.length ? (
        <section className="container callout-section">
          <div className="section-overline">
            <span>LATEST ARTICLES</span>
            <span>FROM THE CURRENT ISSUE</span>
          </div>
          <ArticleList articles={articles.slice(0, 4)} basePath={basePath} />
        </section>
      ) : null}

      <section className="container home-links">
        <div className="section-overline">
          <span>02 — EXPLORE</span>
          <span>JOURNAL INFORMATION</span>
        </div>
        <div className="link-grid">
          <a className="link-card" href={withBase(basePath, "scope")}>
            <span>01 / SCOPE</span>
            <b>Aims &amp; scope</b>
            <p>Subject areas, article types, and readership.</p>
            <em>↗</em>
          </a>
          <a className="link-card" href={withBase(basePath, "editorial-board")}>
            <span>02 / EDITORS</span>
            <b>Editorial board</b>
            <p>Meet the editors and advisory team.</p>
            <em>↗</em>
          </a>
          <a className="link-card" href={withBase(basePath, "authors")}>
            <span>03 / AUTHORS</span>
            <b>Prepare your paper</b>
            <p>Guidelines, formatting, and required files.</p>
            <em>↗</em>
          </a>
          <a className="link-card" href={withBase(basePath, "policies")}>
            <span>04 / POLICIES</span>
            <b>Publishing standards</b>
            <p>Peer review, ethics, licensing, and more.</p>
            <em>↗</em>
          </a>
        </div>
      </section>

      <section className="submit-strip">
        <div className="container strip-inner">
          <div>
            <span className="eyebrow">
              <i /> CALL FOR PAPERS
            </span>
            <h2>Have research to share?</h2>
            <p>Read the submission requirements and current call details.</p>
          </div>
          <a
            className="button-dark"
            href={withBase(basePath, "call-for-papers")}
          >
            View call for papers&nbsp; ↗
          </a>
        </div>
      </section>
    </main>
  );
}
