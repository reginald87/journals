export const ARTICLE_UPLOAD_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "rtf",
  "txt",
  "tex",
  "zip",
  "png",
  "jpg",
  "jpeg",
  "tif",
  "tiff",
  "eps",
  "csv",
  "xlsx",
];

export const PRODUCTION_UPLOAD_EXTENSIONS = ARTICLE_UPLOAD_EXTENSIONS;

export function fileExtension(name: string) {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? "";
  const index = base.lastIndexOf(".");
  return index > -1 ? base.slice(index + 1).toLowerCase() : "";
}

export function isAllowedUpload(name: string, extensions: string[]) {
  return extensions.includes(fileExtension(name));
}

export function safeFileName(name: string) {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? "file";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/^\.+/, "");

  return (cleaned || "file").slice(0, 160);
}

export function buildStorageKey(
  prefix: string,
  id: string,
  folder: string,
  fileName: string,
  now = Date.now(),
) {
  return `${prefix}/${id}/${folder}/${now}-${safeFileName(fileName)}`;
}
