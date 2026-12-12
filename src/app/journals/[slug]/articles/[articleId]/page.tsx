import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArticleMetrics } from "@/components/journal/ArticleMetrics";
import { getJournalContext } from "@/lib/journal-context";
import { articleFileHref, doiUrl, normalizeDoi } from "@/lib/publishing";
import { getArticle, getRelatedArticles } from "@/lib/queries";
import { withBase } from "@/lib/site";

function parseKeywords(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; articleId: string }>;
}): Promise<Metadata> {
  const { slug, articleId } = await params;
  const context = await getJournalContext(slug);
  if (!context) {
    return { title: "Article not found" };
  }

  const article = await getArticle(context.journal.id, articleId);
  if (!article) {
    return { title: "Article not found" };
  }

  const description = article.abstract || context.journal.description;

  return {
    title: article.title,
    description,
    alternates: {
      canonical: `/journals/${context.journal.slug}/articles/${article.id}`,
    },
      openGraph: {
        title: article.title,
        description,
        url: `/journals/${context.journal.slug}/articles/${article.id}`,
        siteName: context.journal.publisher.name,
        type: "article",
        publishedTime: article.publishedAt?.toISOString(),
        authors: article.authors.map((author) => author.name),
      },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function ArticlePage({
  params,
}: PageProps<"/journals/[slug]/articles/[articleId]">) {
  const { slug, articleId } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const article = await getArticle(journal.id, articleId);
  if (!article) notFound();
  const related = await getRelatedArticles(journal.id, article.id, article.sectionId);

  const keywords = parseKeywords(article.keywords);
  const publishedDate = article.publishedAt
    ? new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(article.publishedAt)
    : null;
  const pdfFile = article.files.find((file) => file.kind === "PDF") ?? article.files[0] ?? null;
  const pdfHref = article.pdfUrl ?? (pdfFile ? articleFileHref(pdfFile) : null);
  const authorText = article.authors.map((a) => a.name).join(", ") || "Editorial office";
  const doi = normalizeDoi(article.doi);
  const doiLink = doiUrl(article.doi);
  const year = article.publishedAt?.getFullYear() ?? article.issue?.year;
  const issueLabel = article.issue
    ? [article.issue.volume ? `Vol. ${article.issue.volume}` : null, article.issue.number ? `No. ${article.issue.number}` : null, `(${article.issue.year})`].filter(Boolean).join(" ")
    : null;
  const pages = article.startPage ? `${article.startPage}${article.endPage ? `-${article.endPage}` : ""}` : null;
  const citation = `${authorText} (${year ?? "n.d."}). ${article.title}. ${journal.name}${issueLabel ? `, ${issueLabel}` : ""}${pages ? `, pp. ${pages}` : ""}.${doi ? ` https://doi.org/${doi}` : ""}`;
  const bibtex = `@article{${article.id},\n  title={${article.title.replace(/[{}]/g, "")}},\n  author={${article.authors.map((a) => a.name).join(" and ") || "Unknown"}},\n  journal={${journal.name}},\n  year={${year ?? ""}},${article.issue?.volume ? `\n  volume={${article.issue.volume}},` : ""}${article.issue?.number ? `\n  number={${article.issue.number}},` : ""}${pages ? `\n  pages={${pages}},` : ""}${doi ? `\n  doi={${doi}},` : ""}\n}`;

  return (
    <>
      <ArticleMetrics articleId={article.id} viewCount={(article as { viewCount?: number }).viewCount ?? 0} downloadCount={(article as { downloadCount?: number }).downloadCount ?? 0} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ScholarlyArticle",
            headline: article.title,
            description: article.abstract || undefined,
            datePublished: article.publishedAt?.toISOString() ?? undefined,
            isPartOf: {
              "@type": "Periodical",
              name: context.journal.name,
              ...(context.journal.issn ? { ISSN: context.journal.issn } : {}),
            },
            author: article.authors.map((author) => ({
              "@type": "Person",
              name: author.name,
              ...(author.affiliation ? { affiliation: author.affiliation } : {}),
              ...(author.orcid ? { identifier: { "@type": "ORCID", value: author.orcid } } : {}),
            })),
            publisher: {
              "@type": "Organization",
              name: context.journal.publisher.name,
            },
            ...(article.doi ? { identifier: { "@type": "DOI", value: article.doi } } : {}),
          }),
        }}
      />
      <main className="container article-page">
      <header className="article-header">
        <a
          className="article-tag"
          href={
            article.issue
              ? withBase(basePath, `issues/${article.issue.id}`)
              : withBase(basePath, "current-issue")
          }
        >
          {article.section?.name || "RESEARCH ARTICLE"}
        </a>
        <h1>{article.title}</h1>
        <p className="article-byline">
          {article.authors.length
            ? article.authors.map((author, index) => (
                <span key={author.id}>
                  <b>{author.name}</b>
                  {author.isCorresponding ? " ✉" : ""}
                  {index < article.authors.length - 1 ? ", " : ""}
                </span>
              ))
            : "Author names to be added by the editor"}
        </p>
        <div className="article-submeta">
          {article.doi ? (
            <a href={doiUrl(article.doi) ?? undefined} target="_blank" rel="noreferrer">
              DOI {article.doi}
            </a>
          ) : (
            <span>DOI to be assigned</span>
          )}
          {article.issue ? (
            <span>
              {article.issue.year}
              {article.issue.volume ? ` · VOL. ${article.issue.volume}` : ""}
              {article.issue.number ? ` · NO. ${article.issue.number}` : ""}
            </span>
          ) : null}
          {article.startPage ? (
            <span>
              PP. {article.startPage}
              {article.endPage ? `–${article.endPage}` : ""}
            </span>
          ) : null}
          {publishedDate ? <span>PUBLISHED {publishedDate.toUpperCase()}</span> : null}
        </div>
      </header>

      <section className="article-layout">
        <article className="article-content">
          <h2>Abstract</h2>
          {article.abstract ? (
            <p className="article-abstract">{article.abstract}</p>
          ) : (
            <div className="editor-placeholder">
              ABSTRACT TO BE ADDED BY THE EDITOR
            </div>
          )}

          {keywords.length ? (
            <>
              <h2>Keywords</h2>
              <p className="article-keywords">{keywords.map((k) => <span key={k}>{k}</span>)}</p>
            </>
          ) : null}

          {article.authors.length ? (
            <>
              <h2>Authors and affiliations</h2>
              <div className="article-authors">
                {article.authors.map((author) => (
                  <p key={author.id}>
                    <b>{author.name}</b>{author.isCorresponding ? <span className="article-corresponding">Corresponding author</span> : ""}
                    {author.affiliation ? <span className="article-affiliation">{author.affiliation}</span> : null}
                    {author.orcid ? <a href={`https://orcid.org/${author.orcid}`} target="_blank" rel="noreferrer">ORCID {author.orcid}</a> : null}
                    {author.isCorresponding && author.email ? <a href={`mailto:${author.email}`}>{author.email}</a> : null}
                  </p>
                ))}
              </div>
            </>
          ) : null}

          <h2>How to cite</h2>
          <p className="article-citation">{citation}</p>
          <details className="article-cite-details">
            <summary>BibTeX</summary>
            <pre>{bibtex}</pre>
          </details>

          {article.files.length ? (
            <>
              <h2>Article files</h2>
              {article.files.map((file) => (
                <p key={file.id}>
                  <a className="arrow-link" href={articleFileHref(file)} target="_blank" rel="noreferrer" data-track-download={file.kind === "PDF" ? "1" : undefined}>
                    {file.fileName} <span>?</span>
                  </a>
                  <span className="article-file-meta"> {file.kind}</span>
                </p>
              ))}
            </>
          ) : null}
        </article>

        <aside className="article-side">
          <div className="article-fact-box">
            <h3>ARTICLE DETAILS</h3>
            <dl>
              <div><dt>Journal</dt><dd>{journal.shortName || journal.name}</dd></div>
              <div><dt>Section</dt><dd>{article.section?.name || "Editor to assign"}</dd></div>
              {publishedDate ? <div><dt>Published</dt><dd>{publishedDate}</dd></div> : null}
              {issueLabel ? <div><dt>Issue</dt><dd>{issueLabel}</dd></div> : null}
              {pages ? <div><dt>Pages</dt><dd>{pages}</dd></div> : null}
              <div><dt>License</dt><dd>{article.license || "Editor to confirm"}</dd></div>
              <div><dt>Language</dt><dd>{article.language.toUpperCase()}</dd></div>
              {doi ? <div><dt>DOI</dt><dd><a href={doiLink ?? undefined} target="_blank" rel="noreferrer">{doi}</a></dd></div> : <div><dt>DOI</dt><dd>To be assigned</dd></div>}
            </dl>
          </div>

          {pdfHref ? (
            <a className="article-download" href={pdfHref} target="_blank" rel="noreferrer" data-track-download="1">
              Download PDF
            </a>
          ) : null}

          <div className="article-fact-box">
            <h3>CITE &amp; SHARE</h3>
            <p><a className="arrow-link" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}${doiLink ? `&url=${encodeURIComponent(doiLink)}` : ""}`} target="_blank" rel="noreferrer">Share on X</a></p>
            <p><a className="arrow-link" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(doiLink ?? "")}`} target="_blank" rel="noreferrer">Share on LinkedIn</a></p>
            <p><a className="arrow-link" href={`mailto:?subject=${encodeURIComponent(article.title)}&body=${encodeURIComponent(citation)}`}>Share by email</a></p>
            {doi ? <p><a className="arrow-link" href={doiLink ?? undefined} target="_blank" rel="noreferrer">Open DOI record</a></p> : null}
          </div>

          <div className="article-fact-box article-metrics-box">
            <h3>ARTICLE METRICS</h3>
            <dl>
              <div><dt>Views</dt><dd>{((article as { viewCount?: number }).viewCount ?? 0).toLocaleString()}</dd></div>
              <div><dt>Downloads</dt><dd>{((article as { downloadCount?: number }).downloadCount ?? 0).toLocaleString()}</dd></div>
            </dl>
          </div>

          {related.length ? (
            <div className="article-fact-box">
              <h3>RELATED ARTICLES</h3>
              {related.map((item) => (
                <p key={item.id} style={{ marginBottom: 10 }}>
                  <a className="arrow-link" href={withBase(basePath, `articles/${item.id}`)}>{item.title}</a>
                </p>
              ))}
            </div>
          ) : null}

          <a className="arrow-link" href={withBase(basePath, "current-issue")}>
            Back to current issue
          </a>
        </aside>
      </section>
      </main>
    </>
  );
}
