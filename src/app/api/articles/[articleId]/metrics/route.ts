import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ articleId: string }> },
) {
  const { articleId } = await params;
  const now = new Date();
  const article = await db.article.findFirst({
    where: {
      id: articleId,
      status: "PUBLISHED",
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
    },
    select: { id: true },
  });
  if (!article) return Response.json({ ok: false }, { status: 404 });

  const body = await _request.json().catch(() => ({} as { type?: string }));
  const type = body?.type === "download" ? "download" : "view";

  const updated = await db.article.update({
    where: { id: article.id },
    data:
      type === "download"
        ? { downloadCount: { increment: 1 } }
        : { viewCount: { increment: 1 } },
    select: { viewCount: true, downloadCount: true },
  });

  return Response.json({ ok: true, ...updated });
}
