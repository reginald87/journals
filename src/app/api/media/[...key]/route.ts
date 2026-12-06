import { Readable } from "node:stream";
import { notFound, redirect } from "next/navigation";
import {
  getSubmissionFile,
  getSubmissionFileDownloadUrl,
  streamSubmissionFile,
} from "@/lib/storage";
import { mediaKeyPrefix } from "@/lib/media";

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const storageKey = key.join("/");

  if (
    !storageKey.startsWith(mediaKeyPrefix()) ||
    storageKey.includes("..")
  ) {
    notFound();
  }

  const signedUrl = await getSubmissionFileDownloadUrl(storageKey);
  if (signedUrl) redirect(signedUrl);

  let stored;
  try {
    stored = await getSubmissionFile(storageKey);
  } catch {
    notFound();
  }

  const extension = storageKey.split(".").pop()?.toLowerCase() ?? "";
  const stream = Readable.toWeb(
    streamSubmissionFile(stored.fullPath),
  ) as ReadableStream;

  return new Response(stream, {
    headers: {
      "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream",
      "Content-Length": String(stored.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": "inline",
    },
  });
}
