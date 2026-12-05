import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function siteUrl() {
  const value =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.APP_URL ??
    "http://localhost:3000";
  const url = new URL(value);
  return url;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

}

export async function GET() {
  const baseUrl = siteUrl();
  const now = new Date();

  const articles = await db.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null, lte: now },
      journal: { isPublished: true },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 20,
    include: {
      journal: {
        select: {
          name: true,
          slug: true,
          publisher: { select: { name: true } },
        },
      },
    },
  });

  const items = articles.map((article) => {
    const url = new URL(
      `/journals/${article.journal.slug}/articles/${article.id}`,
      baseUrl,
    ).toString();
    const publishedAt = article.publishedAt
      ? new Date(article.publishedAt).toUTCString()
      : new Date().toUTCString();

    return `
      <item>
        <title>${escapeXml(article.title)}</title>
        <link>${escapeXml(url)}</link>
        <guid isPermaLink="true">${escapeXml(url)}</guid>
        <pubDate>${publishedAt}</pubDate>
        <description>${escapeXml(article.abstract || article.title)}</description>
        <source url="${escapeXml(
          new URL(
            `/journals/${article.journal.slug}`,
            baseUrl,
          ).toString(),
        )}">${escapeXml(article.journal.name)}</source>
      </item>
    `;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Integris Scholarly Publications</title>
    <link>${escapeXml(baseUrl.origin)}</link>
    <description>Latest published research from the journal network.</description>
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
    ${items.join("")}
  </channel>
</rss>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
