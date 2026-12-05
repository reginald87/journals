import { notFound } from "next/navigation";
import { ArticleList } from "@/components/journal/ArticleList";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { getJournalContext } from "@/lib/journal-context";
import { getJournalArticles } from "@/lib/queries";

export default async function JournalArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { slug } = await params;
  const { q } = await searchParams;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const articles = await getJournalArticles(context.journal.id);
  const needle = q?.trim().toLowerCase();
  const filtered = needle
    ? articles.filter((article) =>
        [
          article.title,
          article.abstract,
          article.keywords,
          ...article.authors.map((author) => author.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      )
    : articles;

  return (
    <main className="container">
      <PageHero
        eyebrow="ARCHIVE RESEARCH"
        title="Research,<br><em>by article.</em>"
        lead="Browse the published article archive for this journal and search by title, abstract, keyword, or author."
      />
      <SectionOverline
        left="05 - ARTICLES"
        right={
          filtered.length
            ? `${filtered.length} PUBLISHED ARTICLE${filtered.length === 1 ? "" : "S"}`
            : "NO ARTICLES YET"
        }
      />
      <section className="page-body">
        <ArticleList articles={filtered} basePath={context.basePath} />
      </section>
    </main>
  );
}
