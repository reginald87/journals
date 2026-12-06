import { putSubmissionFile } from "@/lib/storage";
import { buildStorageKey, isAllowedUpload } from "@/lib/uploads";
import {
  imageItemsJson,
  imageListJson,
  mediaHref,
  normalizeImageItem,
  parseImageItems,
  parseImageList,
  type ImageItem,
} from "@/lib/image-url";

export {
  imageItemsJson,
  imageListJson,
  mediaHref,
  normalizeImageItem,
  parseImageItems,
  parseImageList,
  type ImageItem,
};

export const IMAGE_UPLOAD_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "avif",
];

export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;

const MEDIA_KEY_PREFIX = "media/";

export function imageFiles(formData: FormData, field: string) {
  return formData
    .getAll(field)
    .filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );
}

export async function saveImageFile(
  file: File,
  prefix: string,
  id: string,
  folder: string,
) {
  if (!isAllowedUpload(file.name, IMAGE_UPLOAD_EXTENSIONS)) {
    throw new Error("Images must be JPG, PNG, WebP, GIF, or AVIF files.");
  }
  if (file.size > IMAGE_MAX_BYTES) {
    throw new Error("Images must be 8 MB or smaller.");
  }

  const storageKey = buildStorageKey(prefix, id, folder, file.name);
  await putSubmissionFile(storageKey, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || null,
  });
  return storageKey;
}

export async function replaceImageFile(key: string, file: File) {
  if (!key.startsWith("media/") || key.split("/").includes("..")) {
    throw new Error("That media file cannot be replaced.");
  }
  if (!isAllowedUpload(file.name, IMAGE_UPLOAD_EXTENSIONS)) {
    throw new Error("Images must be JPG, PNG, WebP, GIF, or AVIF files.");
  }
  if (file.size > IMAGE_MAX_BYTES) {
    throw new Error("Images must be 8 MB or smaller.");
  }

  await putSubmissionFile(key, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || null,
  });
  return key;
}

export async function appendImages(
  formData: FormData,
  field: string,
  existing: string[],
  prefix: string,
  id: string,
  folder: string,
) {
  const files = imageFiles(formData, field);
  if (files.length === 0) return existing;
  const uploaded = [];
  for (const file of files) {
    uploaded.push(await saveImageFile(file, prefix, id, folder));
  }
  return [...existing, ...uploaded];
}

export async function appendImageItems(
  formData: FormData,
  field: string,
  existing: ImageItem[],
  prefix: string,
  id: string,
  folder: string,
) {
  const keys = await appendImages(
    formData,
    field,
    existing.map((item) => item.key),
    prefix,
    id,
    folder,
  );
  return keys.map(
    (key, index) =>
      existing[index] ?? normalizeImageItem(key) ?? {
        key,
        alt: "",
        caption: "",
        focalX: 50,
        focalY: 50,
      },
  );
}

export function mediaKeyPrefix() {
  return MEDIA_KEY_PREFIX;
}
