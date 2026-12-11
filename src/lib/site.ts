import { headers } from "next/headers";

export async function getRequestHost() {
  const headerList = await headers();
  const host =
    headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost";
  return host.split(":")[0].toLowerCase();
}

export function isJournalHost(host: string, subdomain: string) {
  const target = subdomain.toLowerCase();
  const labels = host.split(".");

  if (host.endsWith(".localhost")) {
    return labels[0] === target;
  }

  if (labels.length >= 3) {
    return labels[0] === target;
  }

  return false;
}

export async function getJournalBasePath(journal: {
  slug: string;
  subdomain: string;
}) {
  const host = await getRequestHost();
  return isJournalHost(host, journal.subdomain)
    ? ""
    : `/journals/${journal.slug}`;
}

export async function getJournalSiteHref(journal: {
  slug: string;
  subdomain: string;
}) {
  const headerList = await headers();
  const rawHost = headerList.get("x-forwarded-host") ?? headerList.get("host");

  if (!rawHost) return `/journals/${journal.slug}`;

  const [hostname, port] = rawHost.split(":");
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return `/journals/${journal.slug}`;
  }

  const labels = hostname.split(".");
  const publisherHost = labels.length >= 3 ? labels.slice(1).join(".") : hostname;
  const protocol =
    headerList.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "development" ? "http" : "https");

  return `${protocol}://${journal.subdomain}.${publisherHost}${port ? `:${port}` : ""}`;
}

export function withBase(basePath: string, path: string) {
  if (!path) return basePath || "/";
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const normalised = path.startsWith("/") ? path.slice(1) : path;
  return basePath ? `${basePath}/${normalised}` : `/${normalised}`;
}

export async function getPublisherUrl() {
  const headerList = await headers();
  const rawHost = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol =
    headerList.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "development" ? "http" : "https");

  if (!rawHost) return "/";

  const [hostname, port] = rawHost.split(":");
  const labels = hostname.split(".");

  let publisherHost = hostname;
  if (hostname.endsWith(".localhost") && labels.length > 1) {
    publisherHost = "localhost";
  } else if (labels.length >= 3) {
    publisherHost = labels.slice(1).join(".");
  }

  return `${protocol}://${publisherHost}${port ? `:${port}` : ""}`;
}
