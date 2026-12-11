export type ImageItem = {
  key: string;
  alt: string;
  caption: string;
  focalX: number;
  focalY: number;
};

function clampPercent(value: unknown, fallback = 50) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(100, Math.max(0, Math.round(number)));
}

export function normalizeImageItem(value: unknown): ImageItem | null {
  if (typeof value === "string" && value.length > 0) {
    return { key: value, alt: "", caption: "", focalX: 50, focalY: 50 };
  }
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const key =
    typeof record.key === "string"
      ? record.key
      : typeof record.url === "string"
        ? record.url
        : "";
  if (!key) return null;

  return {
    key,
    alt: typeof record.alt === "string" ? record.alt : "",
    caption: typeof record.caption === "string" ? record.caption : "",
    focalX: clampPercent(record.focalX),
    focalY: clampPercent(record.focalY),
  };
}

export function parseImageItems(value: string | null | undefined) {
  if (!value) return [] as ImageItem[];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .map(normalizeImageItem)
        .filter((item): item is ImageItem => Boolean(item));
    }
  } catch {
    return [] as ImageItem[];
  }
  return [] as ImageItem[];
}

export function parseImageList(value: string | null | undefined) {
  return parseImageItems(value).map((item) => item.key);
}

export function imageItemsJson(items: ImageItem[]) {
  return JSON.stringify(items.map((item) => normalizeImageItem(item)));
}

export function imageListJson(list: Array<string | ImageItem>) {
  return imageItemsJson(
    list
      .map(normalizeImageItem)
      .filter((item): item is ImageItem => Boolean(item)),
  );
}

export function mediaHref(value: string | null | undefined) {
  if (!value) return null;
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  if (value.startsWith("/")) return base ? `${base}${value}` : value;
  const encoded = value
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
  const path = `/api/media/${encoded}`;
  return base ? `${base}${path}` : path;
}
