import type { MetadataRoute } from "next";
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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl();
  const now = new Date();

  const journals = await db.journal.findMany({
    where: { isPublished: true },
    orderBy: { sortOrder: "asc" },
    include: {
      articles: {
        where: {
          status: "PUBLISHED",
          OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
        },
        select: { id: true, publishedAt: true },
      },
    },
  });

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl.origin,
      lastModified: now,
    },
  ];

  for (const journal of journals) {
    entries.push({
      url: new URL(`/journals/${journal.slug}`, baseUrl).toString(),
      lastModified: journal.updatedAt,
    });

    for (const article of journal.articles) {
      entries.push({
        url: new URL(
          `/journals/${journal.slug}/articles/${article.id}`,
          baseUrl,
        ).toString(),
        lastModified: article.publishedAt ?? journal.updatedAt,
      });
    }
  }

  return entries;
}
