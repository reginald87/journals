import { Readable } from "node:stream";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSubmissionFile, getSubmissionFileDownloadUrl, streamSubmissionFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ issueId: string }> },
) {
  const { issueId } = await params;
  const issue = await db.issue.findUnique({
    where: { id: issueId },
    select: { id: true, pdfUrl: true, publishedAt: true },
  });
  if (!issue?.pdfUrl) notFound();
  if (issue.publishedAt && issue.publishedAt > new Date()) notFound();

  const storageKey = issue.pdfUrl;
  if (/^https?:\/\//i.test(storageKey)) redirect(storageKey);

  const signedUrl = await getSubmissionFileDownloadUrl(storageKey);
  if (signedUrl) redirect(signedUrl);

  let stored;
  try {
    stored = await getSubmissionFile(storageKey);
  } catch {
    notFound();
  }

  const stream = Readable.toWeb(streamSubmissionFile(stored.fullPath)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(stored.size),
      "Content-Disposition": `inline; filename="issue-${issue.id}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
