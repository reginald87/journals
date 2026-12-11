import { Readable } from "node:stream";
import { getCurrentUser, isPublisherAdmin } from "@/lib/auth";
import { canManageJournal } from "@/lib/admin";
import { db } from "@/lib/db";
import {
  getSubmissionFile,
  getSubmissionFileDownloadUrl,
  streamSubmissionFile,
} from "@/lib/storage";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;

  const file = await db.articleFile.findUnique({
    where: { id: fileId },
    include: { article: { select: { id: true, journalId: true, status: true, publishedAt: true } } },
  });

  if (!file) notFound();

  const now = new Date();
  const isPubliclyVisible = file.article.status === "PUBLISHED" && (!file.article.publishedAt || file.article.publishedAt <= now);

  if (!file.isPublic || !isPubliclyVisible) {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=/api/article-files/${fileId}`);
    if (
      !isPublisherAdmin(user.role) &&
      !(await canManageJournal(user, file.article.journalId))
    ) {
      notFound();
    }
  }

  if (file.isPublic && isPubliclyVisible) {
    await db.article.update({ where: { id: file.article.id }, data: { downloadCount: { increment: 1 } } }).catch(() => undefined);
  }

  const signedUrl = await getSubmissionFileDownloadUrl(file.storageKey);
  if (signedUrl) redirect(signedUrl);

  let stored;
  try {
    stored = await getSubmissionFile(file.storageKey);
  } catch {
    notFound();
  }

  const stream = Readable.toWeb(
    streamSubmissionFile(stored.fullPath),
  ) as ReadableStream;

  return new Response(stream, {
    headers: {
      "Content-Type": file.mimeType || "application/octet-stream",
      "Content-Length": String(stored.size),
      "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": file.isPublic ? "public, max-age=3600" : "private, no-store",
    },
  });
}
