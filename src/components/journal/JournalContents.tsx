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

export function JournalContents({
  articles,
  basePath,
}: {
  articles: ArticleWithAuthors[];
  basePath: string;
}) {
  return (
    <ol className="contents-list">
      {articles.map((article, index) => (
        <li className="contents-item" key={article.id}>
          <a href={withBase(basePath, `articles/${article.id}`)}>
            <span className="contents-num">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="contents-body">
              {article.section ? (
                <span className="contents-tag">{article.section.name}</span>
              ) : null}
              <span className="contents-title">{article.title}</span>
              <span className="contents-authors">{authorLine(article)}</span>
            </span>
            <span className="contents-leader" aria-hidden="true" />
            <span className="contents-pages">
              {pageRange(article) ?? "—"}
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}
