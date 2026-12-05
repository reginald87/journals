import { Readable } from "node:stream";
import { getSubmissionFile, getSubmissionFileDownloadUrl, streamSubmissionFile } from "@/lib/storage";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, isPublisherAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function canAccessSubmission(user: { id: string; role: string }, submission: { submittedById: string; assignedEditorId: string | null; authors: { userId: string | null }[]; reviewRounds: { assignments: { reviewerId: string; status: string }[] }[]; journal: { members: { isActive: boolean; role: string }[] } }) {
  if (isPublisherAdmin(user.role)) return true;
  if (submission.journal.members.some((m) => m.isActive && m.role === "MANAGER")) return true;
  if (submission.assignedEditorId === user.id) return true;
  if (submission.submittedById === user.id) return true;
  if (submission.authors.some((a) => a.userId === user.id)) return true;
  if (submission.reviewRounds.some((r) => r.assignments.some((a) => a.reviewerId === user.id && a.status !== 'DECLINED'))) return true;
  return false;
}

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/api/files/${fileId}`);

  const file = await db.submissionFile.findUnique({
    where: { id: fileId },
    include: {
      submission: {
        include: {
          authors: { select: { userId: true } },
          reviewRounds: { include: { assignments: { select: { reviewerId: true, status: true } } } },
          journal: { include: { members: { where: { userId: user.id, isActive: true }, select: { role: true, isActive: true } } } },
        },
      },
    },
  });

  if (!file || !file.submission) notFound();
  if (!canAccessSubmission(user, file.submission as never)) notFound();

  const signedUrl = await getSubmissionFileDownloadUrl(file.storageKey);
  if (signedUrl) redirect(signedUrl);

  let stored;
  try {
    stored = await getSubmissionFile(file.storageKey);
  } catch {
    notFound();
  }

  const stream = Readable.toWeb(streamSubmissionFile(stored.fullPath)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": file.mimeType || "application/octet-stream",
      "Content-Length": String(stored.size),
      "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
