import { doiUrl } from "@/lib/publishing";
import type { ArticleWithAuthors } from "@/lib/queries";
import { withBase } from "@/lib/site";

function authorLine(article: ArticleWithAuthors) {
  if (!article.authors.length) return "Authors to be added";
  return article.authors
    .map((author) => author.name)
    .filter(Boolean)
    .join(", ");
}

function pageRange(article: ArticleWithAuthors) {
  if (!article.startPage) return null;
  return article.endPage
    ? `${article.startPage}–${article.endPage}`
    : article.startPage;
}

export function ArticleList({
  articles,
  basePath,
}: {
  articles: ArticleWithAuthors[];
  basePath: string;
}) {
  if (!articles.length) {
    return (
      <div className="editor-placeholder">
        No published articles yet. The first release will appear here.
      </div>
    );
  }

  return (
    <ol className="article-list">
      {articles.map((article, index) => (
        <li className="article-row" key={article.id}>
          <span className="article-index">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div>
            {article.section ? (
              <span className="article-tag">{article.section.name}</span>
            ) : null}
            <h3>
              <a href={withBase(basePath, `articles/${article.id}`)}>
                {article.title}
              </a>
            </h3>
            <p className="article-authors">{authorLine(article)}</p>
            <div className="article-meta">
              {pageRange(article) ? <span>PP. {pageRange(article)}</span> : null}
              {article.doi ? (
                <a href={doiUrl(article.doi) ?? undefined} target="_blank" rel="noreferrer">
                  DOI {article.doi}
                </a>
              ) : null}
              {article.pdfUrl ? (
                <a href={article.pdfUrl} target="_blank" rel="noreferrer">
                  PDF ↗
                </a>
              ) : null}
            </div>
          </div>
          <a
            className="article-open"
            href={withBase(basePath, `articles/${article.id}`)}
            aria-label={`Read ${article.title}`}
          >
            ↗
          </a>
        </li>
      ))}
    </ol>
  );
}
