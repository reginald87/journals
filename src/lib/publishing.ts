export function normalizeDoi(value: string | null | undefined) {
  const normalized = (value ?? "")
    .trim()
    .replace(/^doi:\s*/i, "")
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/\s+/g, "");

  return normalized || null;
}

export function doiUrl(value: string | null | undefined) {
  const doi = normalizeDoi(value);
  return doi ? `https://doi.org/${doi}` : null;
}

export function isScheduledPublication(
  publishedAt: Date | null | undefined,
  now = new Date(),
) {
  return Boolean(publishedAt && publishedAt > now);
}

export function isPubliclyVisible(
  publishedAt: Date | null | undefined,
  now = new Date(),
) {
  return !publishedAt || publishedAt <= now;
}

export function articleFileHref(file: { id: string; storageKey: string }) {
  return /^https?:\/\//i.test(file.storageKey)
    ? file.storageKey
    : `/api/article-files/${file.id}`;
}
