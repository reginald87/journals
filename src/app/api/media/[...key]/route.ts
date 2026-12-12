import { Readable } from "node:stream";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { notFound, redirect } from "next/navigation";
import { getSubmissionFile, getSubmissionFileDownloadUrl } from "@/lib/storage";
import { mediaKeyPrefix } from "@/lib/media";

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
};

function localSeedPath(storageKey: string) {
  const safe = storageKey.split("/").filter(Boolean);
  return path.join(process.cwd(), "public", "media-seed", ...safe);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const storageKey = key.join("/");

  if (!storageKey.startsWith(mediaKeyPrefix()) || storageKey.includes("..")) {
    notFound();
  }

  const signedUrl = await getSubmissionFileDownloadUrl(storageKey).catch(() => null);
  if (signedUrl) redirect(signedUrl);

  let fullPath: string;
  let size: number;
  try {
    const stored = await getSubmissionFile(storageKey);
    fullPath = stored.fullPath;
    size = stored.size;
  } catch {
    try {
      const seed = localSeedPath(storageKey);
      const info = await stat(seed);
      fullPath = seed;
      size = info.size;
    } catch {
      notFound();
    }
  }

  const extension = storageKey.split(".").pop()?.toLowerCase() ?? "";
  const stream = Readable.toWeb(createReadStream(fullPath)) as ReadableStream;

  return new Response(stream, {
    headers: {
      "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream",
      "Content-Length": String(size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": "inline",
    },
  });
}
