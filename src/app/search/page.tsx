import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getPublisher } from "@/lib/queries";
import { getJournalSiteHref } from "@/lib/site";
import { mediaHref } from "@/lib/media";
import "../directory.css";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const publisher = await getPublisher();
  const now = new Date();

  const [journals, articles] = q
    ? await Promise.all([
        db.journal.findMany({
          where: {
            isPublished: true,
            OR: [
              { name: { contains: q } },
              { shortName: { contains: q } },
              { discipline: { contains: q } },
              { description: { contains: q } },
            ],
          },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          take: 12,
        }),
        db.article.findMany({
          where: {
            status: "PUBLISHED",
            journal: { isPublished: true },
            OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
            AND: [
              {
                OR: [
                  { title: { contains: q } },
                  { abstract: { contains: q } },
                  { doi: { contains: q } },
                  { keywords: { contains: q } },
                  { authors: { some: { name: { contains: q } } } },
                ],
              },
            ],
          },
          orderBy: [{ publishedAt: "desc" }],
          take: 30,
          include: {
            journal: { select: { name: true, shortName: true, slug: true } },
            authors: { orderBy: { sortOrder: "asc" }, take: 6 },
            issue: true,
          },
        }),
      ])
    : [[], []];

  const hrefs = await Promise.all(journals.map((j) => getJournalSiteHref(j)));

  return (
    <main className="search-page">
      <header className="search-head">
        <div className="wrap">
          <Link className="publisher-mark" href="/">
            {publisher?.logoUrl ? (
              <img className="publisher-seal publisher-seal-logo" src={mediaHref(publisher.logoUrl) ?? ""} alt="" />
            ) : (
              <span className="publisher-seal">I</span>
            )}
            <span className="publisher-wordmark">
              <b>Integris Scholarly</b>
              <small>Publications Limited</small>
            </span>
          </Link>
          <p className="eyebrow" style={{ marginTop: 28 }}>SEARCH</p>
          <h1>Find research and <em>journals.</em></h1>
          <form className="hero-search search-form" action="/search" method="get" role="search">
            <label>
              <span className="sr-only">Search</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              <input name="q" defaultValue={q} placeholder="Search by title, author, keyword, DOI, or journal" type="search" />
            </label>
            <button type="submit">Search</button>
          </form>
        </div>
      </header>
      <section className="section">
        <div className="wrap">
          {!q ? <p className="search-empty">Enter a search term to find published articles and journals.</p> : null}
          {q ? <p className="search-summary">Results for <b>“{q}”</b> - {journals.length} journal{journals.length === 1 ? "" : "s"}, {articles.length} article{articles.length === 1 ? "" : "s"}</p> : null}

          {journals.length > 0 ? (
            <div className="search-block">
              <h2>Journals</h2>
              <div className="search-journals">
                {journals.map((j, i) => (
                  <a key={j.id} className="search-journal" href={hrefs[i]}>
                    <span className="search-journal-discipline">{j.discipline || "Journal"}</span>
                    <b>{j.name}</b>
                    <span>{j.description || j.tagline || "View journal site"}</span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {articles.length > 0 ? (
            <div className="search-block">
              <h2>Articles</h2>
              <div className="search-articles">
                {articles.map((a) => (
                  <a key={a.id} className="search-article" href={`/journals/${a.journal.slug}/articles/${a.id}`}>
                    <span className="search-article-meta">{a.journal.shortName || a.journal.name}{a.publishedAt ? ` · ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(a.publishedAt)}` : ""}</span>
                    <h3>{a.title}</h3>
                    <p>{a.authors.length ? a.authors.map((au) => au.name).join(", ") : "Authors to be added"}</p>
                    {a.doi ? <span className="search-doi">DOI {a.doi}</span> : null}
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {q && journals.length === 0 && articles.length === 0 ? <p className="search-empty">No results found. Try a different title, author name, keyword, DOI, or journal name.</p> : null}
        </div>
      </section>
    </main>
  );
}
