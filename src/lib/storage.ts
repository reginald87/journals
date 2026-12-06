import { mkdir, readdir, stat, unlink, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StoredFile = {
  key: string;
  size: number;
  updatedAt: Date;
};

const root = path.join(process.cwd(), "private", "uploads");

function storageDriver() {
  return process.env.STORAGE_DRIVER?.toLowerCase() === "s3" ? "s3" : "local";
}

function normalizeKey(storageKey: string) {
  return storageKey
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .filter((part) => part !== "." && part !== "..")
    .join("/");
}

function resolveKey(storageKey: string) {
  const key = normalizeKey(storageKey);
  return { key, fullPath: path.join(root, ...key.split("/")) };
}

function s3Key(storageKey: string) {
  const key = normalizeKey(storageKey);
  const prefix = (process.env.S3_PREFIX ?? "").replace(/^\/+|\/+$/g, "");
  return prefix ? `${prefix}/${key}` : key;
}

function s3PrefixFor(objectKey: string) {
  const prefix = (process.env.S3_PREFIX ?? "").replace(/^\/+|\/+$/g, "");
  return prefix && objectKey.startsWith(`${prefix}/`)
    ? objectKey.slice(prefix.length + 1)
    : objectKey;
}

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required when STORAGE_DRIVER=s3.`);
  return value;
}

let client: S3Client | null = null;

function s3Client() {
  if (client) return client;
  client = new S3Client({
    region: process.env.S3_REGION ?? "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: requiredEnv("S3_ACCESS_KEY_ID"),
      secretAccessKey: requiredEnv("S3_SECRET_ACCESS_KEY"),
    },
  });
  return client;
}

export async function putSubmissionFile(
  storageKey: string,
  bytes: Buffer,
  options: { contentType?: string | null } = {},
) {
  const key = normalizeKey(storageKey);

  if (storageDriver() === "s3") {
    await s3Client().send(
      new PutObjectCommand({
        Bucket: requiredEnv("S3_BUCKET"),
        Key: s3Key(key),
        Body: bytes,
        ContentType: options.contentType || "application/octet-stream",
      }),
    );
    return { storageKey: key };
  }

  const { fullPath } = resolveKey(key);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
  return { storageKey: key };
}

export async function getSubmissionFile(storageKey: string) {
  const { fullPath } = resolveKey(storageKey);
  const info = await stat(fullPath);
  return { fullPath, size: info.size };
}

export async function getSubmissionFileDownloadUrl(storageKey: string) {
  if (storageDriver() !== "s3") return null;

  return getSignedUrl(
    s3Client(),
    new GetObjectCommand({
      Bucket: requiredEnv("S3_BUCKET"),
      Key: s3Key(storageKey),
    }),
    { expiresIn: 60 * 5 },
  );
}

export function streamSubmissionFile(fullPath: string) {
  return createReadStream(fullPath);
}

async function walkLocalFiles(dir: string, files: StoredFile[]) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkLocalFiles(fullPath, files);
      continue;
    }
    if (!entry.isFile()) continue;

    const info = await stat(fullPath);
    const key = path
      .relative(root, fullPath)
      .split(path.sep)
      .join("/");
    files.push({ key, size: info.size, updatedAt: info.mtime });
  }
}

export async function listStorageFiles(prefix = ""): Promise<StoredFile[]> {
  const normalizedPrefix = normalizeKey(prefix);

  if (storageDriver() === "s3") {
    const files: StoredFile[] = [];
    let token: string | undefined;
    const basePrefix = s3Key(normalizedPrefix);
    const objectPrefix = basePrefix ? `${basePrefix.replace(/\/+$/, "")}/` : "";

    do {
      const response = await s3Client().send(
        new ListObjectsV2Command({
          Bucket: requiredEnv("S3_BUCKET"),
          Prefix: objectPrefix,
          ContinuationToken: token,
        }),
      );
      for (const object of response.Contents ?? []) {
        if (!object.Key) continue;
        const key = s3PrefixFor(object.Key);
        files.push({
          key,
          size: object.Size ?? 0,
          updatedAt: object.LastModified ?? new Date(0),
        });
      }
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (token);

    return files;
  }

  const files: StoredFile[] = [];
  const start = normalizedPrefix
    ? path.join(root, ...normalizedPrefix.split("/"))
    : root;
  await walkLocalFiles(start, files);
  return files.filter((file) => file.key.startsWith(normalizedPrefix));
}

export async function deleteStorageFile(storageKey: string) {
  const key = normalizeKey(storageKey);
  if (storageDriver() === "s3") {
    await s3Client().send(
      new DeleteObjectCommand({
        Bucket: requiredEnv("S3_BUCKET"),
        Key: s3Key(key),
      }),
    );
    return;
  }

  const { fullPath } = resolveKey(key);
  await unlink(fullPath);
}

export function normalizeStorageKey(storageKey: string) {
  return normalizeKey(storageKey);
}
