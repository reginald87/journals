export type CmsLink = { label: string; href: string };
export type PathwayCard = { title: string; copy: string; href: string };
export type PublishCard = {
  tag: string;
  title: string;
  copy: string;
  cta: string;
  href: string;
};
export type Principle = { title: string; copy: string };
export type FooterColumn = { title: string; links: CmsLink[] };
export type ExploreCard = { tag: string; title: string; copy: string; href: string };
export type Standard = { title: string; copy: string; href?: string };

export const DEFAULT_UTILITY_TAGLINE = "Independent scholarly publishing";

export const DEFAULT_UTILITY_LINKS: CmsLink[] = [
  { label: "For authors", href: "#publish" },
  { label: "For reviewers", href: "#about" },
  { label: "For editors", href: "#publish" },
  { label: "Publisher portal", href: "/login?next=/admin" },
];

export const DEFAULT_PATHWAYS: PathwayCard[] = [
  {
    title: "Authors",
    copy: "Find the right journal, review guidance, and submit your manuscript.",
    href: "submit",
  },
  {
    title: "Reviewers",
    copy: "Understand peer-review expectations, ethics, and editorial standards.",
    href: "policies",
  },
  {
    title: "Editors",
    copy: "Access the publisher portal to manage journal content and workflows.",
    href: "portal",
  },
];

export const DEFAULT_PUBLISH_CARDS: PublishCard[] = [
  {
    tag: "01 / Authors",
    title: "Publish your research",
    copy: "Review the scope, author guidance, and submission requirements for your chosen journal.",
    cta: "Author guidance",
    href: "authors",
  },
  {
    tag: "02 / Reviewers",
    title: "Support rigorous review",
    copy: "Read the editorial and peer-review policies that guide assessment across the network.",
    cta: "Review policies",
    href: "policies",
  },
  {
    tag: "03 / Editors",
    title: "Manage a journal",
    copy: "Journal teams use the shared publisher CMS for identity, public pages, navigation, and editorial information.",
    cta: "Publisher portal",
    href: "portal",
  },
];

export const DEFAULT_PUBLISH_INTRO =
  "The network supports authors, reviewers, and editorial teams through a clear, journal-led publishing process.";

export const DEFAULT_ABOUT_INTRO =
  "{{publisher}} brings together scholarly journals under one publishing platform while preserving the editorial identity of each title. Journal teams control their scope, public pages, navigation, and editorial information through a shared CMS.";

export const DEFAULT_PRINCIPLES: Principle[] = [
  {
    title: "Journal-led identity",
    copy: "Every title has a distinct discipline, editorial team, and public site, supported by one shared publishing system.",
  },
  {
    title: "Clear submission routes",
    copy: "Authors can move from journal discovery to guidance and online submission without losing the thread.",
  },
  {
    title: "Publishing transparency",
    copy: "Scope, policies, editorial information, and publication details live with each journal and remain easy to find.",
  },
];

export const DEFAULT_FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Explore",
    links: [
      { label: "Featured journals", href: "#journals" },
      { label: "Browse subjects", href: "#subjects" },
      { label: "Full catalogue", href: "#catalogue" },
      { label: "Latest research", href: "latest" },
    ],
  },
  {
    title: "Publish",
    links: [
      { label: "Author guidance", href: "authors" },
      { label: "Submit a manuscript", href: "submit" },
      { label: "Policies", href: "policies" },
      { label: "Publishing process", href: "#publish" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Publisher portal", href: "/login?next=/admin" },
      { label: "About the publisher", href: "#about" },
    ],
  },
];

export const DEFAULT_FOOTER_NOTE = "Research. Review. Publish.";

export const DEFAULT_JOURNAL_EXPLORE: ExploreCard[] = [
  {
    tag: "Scope",
    title: "Aims & scope",
    copy: "Subject areas, article types, and readership.",
    href: "scope",
  },
  {
    tag: "Editors",
    title: "Editorial board",
    copy: "Meet the editors and advisory team.",
    href: "editorial-board",
  },
  {
    tag: "Authors",
    title: "Prepare your paper",
    copy: "Guidelines, formatting, and required files.",
    href: "authors",
  },
  {
    tag: "Policies",
    title: "Publishing standards",
    copy: "Peer review, ethics, licensing, and more.",
    href: "policies",
  },
];

export const DEFAULT_JOURNAL_STANDARDS: Standard[] = [
  {
    title: "Peer-reviewed",
    copy: "Editorial review designed to support quality and rigor.",
  },
  {
    title: "Author-focused",
    copy: "Clear guidance from submission through publication decisions.",
  },
  {
    title: "Discoverable",
    copy: "Structured issues, article pages, and archive access.",
  },
  {
    title: "Integrity-led",
    copy: "Publishing policies that protect research standards.",
  },
];

export const DEFAULT_JOURNAL_FOOTER: FooterColumn[] = [
  {
    title: "THE JOURNAL",
    links: [
      { label: "About", href: "about" },
      { label: "Aims & scope", href: "scope" },
      { label: "Editorial board", href: "editorial-board" },
      { label: "Policies", href: "policies" },
    ],
  },
  {
    title: "FOR AUTHORS",
    links: [
      { label: "Call for papers", href: "call-for-papers" },
      { label: "Author guidelines", href: "authors" },
      { label: "Submit your manuscript", href: "submit" },
      { label: "Archives", href: "archives" },
    ],
  },
  {
    title: "PUBLISHER",
    links: [
      { label: "All journals", href: "publisher" },
      { label: "Contact", href: "contact" },
      { label: "Publishing standards", href: "policies" },
    ],
  },
];

export const DEFAULT_JOURNAL_FOOTER_NOTE =
  "Journal content is managed by the publisher.";

function parseJsonArray(value: string | null | undefined): unknown[] | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

function stringField(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "string" ? (record[key] as string) : "";
}

function asRecord(value: unknown) {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

export function parseLinks(
  value: string | null | undefined,
  fallback: CmsLink[] = [],
): CmsLink[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const label = stringField(record, "label");
      const href = stringField(record, "href");
      return label && href ? { label, href } : null;
    })
    .filter((item): item is CmsLink => Boolean(item));
}

export function parsePathways(
  value: string | null | undefined,
  fallback: PathwayCard[] = DEFAULT_PATHWAYS,
): PathwayCard[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      const copy = stringField(record, "copy");
      const href = stringField(record, "href");
      return title && href ? { title, copy, href } : null;
    })
    .filter((item): item is PathwayCard => Boolean(item));
}

export function parsePublishCards(
  value: string | null | undefined,
  fallback: PublishCard[] = DEFAULT_PUBLISH_CARDS,
): PublishCard[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      const href = stringField(record, "href");
      return title && href
        ? {
            tag: stringField(record, "tag"),
            title,
            copy: stringField(record, "copy"),
            cta: stringField(record, "cta"),
            href,
          }
        : null;
    })
    .filter((item): item is PublishCard => Boolean(item));
}

export function parsePrinciples(
  value: string | null | undefined,
  fallback: Principle[] = DEFAULT_PRINCIPLES,
): Principle[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      return title
        ? { title, copy: stringField(record, "copy") }
        : null;
    })
    .filter((item): item is Principle => Boolean(item));
}

export function parseFooterColumns(
  value: string | null | undefined,
  fallback: FooterColumn[] = DEFAULT_FOOTER_COLUMNS,
): FooterColumn[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      const links = Array.isArray(record.links)
        ? record.links
            .map((link) => {
              const linkRecord = asRecord(link);
              if (!linkRecord) return null;
              const label = stringField(linkRecord, "label");
              const href = stringField(linkRecord, "href");
              return label && href ? { label, href } : null;
            })
            .filter((link): link is CmsLink => Boolean(link))
        : [];
      return title ? { title, links } : null;
    })
    .filter((item): item is FooterColumn => Boolean(item));
}

export function parseExploreCards(
  value: string | null | undefined,
  fallback: ExploreCard[] = DEFAULT_JOURNAL_EXPLORE,
): ExploreCard[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      return title
        ? {
            tag: stringField(record, "tag"),
            title,
            copy: stringField(record, "copy"),
            href: stringField(record, "href"),
          }
        : null;
    })
    .filter((item): item is ExploreCard => Boolean(item));
}

export function parseStandards(
  value: string | null | undefined,
  fallback: Standard[] = DEFAULT_JOURNAL_STANDARDS,
): Standard[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return fallback;
  return parsed
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const title = stringField(record, "title");
      const href = stringField(record, "href");
      return title
        ? { title, copy: stringField(record, "copy"), ...(href ? { href } : {}) }
        : null;
    })
    .filter((item): item is Standard => Boolean(item));
}

export function parseStringList(value: string | null | undefined): string[] {
  const parsed = parseJsonArray(value);
  if (!parsed) return [];
  return parsed.filter((item): item is string => typeof item === "string");
}

export function lines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function cells(value: string) {
  return value.split("|").map((cell) => cell.trim());
}

export function linksToText(links: CmsLink[]) {
  return links.map((link) => `${link.label} | ${link.href}`).join("\n");
}

export function linksFromText(value: string): CmsLink[] {
  return lines(value)
    .map((line) => {
      const [label, href] = cells(line);
      return label && href ? { label, href } : null;
    })
    .filter((link): link is CmsLink => Boolean(link));
}

export function pathwaysToText(cards: PathwayCard[]) {
  return cards.map((card) => `${card.title} | ${card.copy} | ${card.href}`).join("\n");
}

export function pathwaysFromText(value: string): PathwayCard[] {
  return lines(value)
    .map((line) => {
      const [title, copy, href] = cells(line);
      return title && href ? { title, copy: copy ?? "", href } : null;
    })
    .filter((card): card is PathwayCard => Boolean(card));
}

export function publishCardsToText(cards: PublishCard[]) {
  return cards
    .map((card) => `${card.tag} | ${card.title} | ${card.copy} | ${card.cta} | ${card.href}`)
    .join("\n");
}

export function publishCardsFromText(value: string): PublishCard[] {
  return lines(value)
    .map((line) => {
      const [tag, title, copy, cta, href] = cells(line);
      return title && href
        ? { tag: tag ?? "", title, copy: copy ?? "", cta: cta ?? "", href }
        : null;
    })
    .filter((card): card is PublishCard => Boolean(card));
}

export function principlesToText(principles: Principle[]) {
  return principles.map((item) => `${item.title} | ${item.copy}`).join("\n");
}

export function principlesFromText(value: string): Principle[] {
  return lines(value)
    .map((line) => {
      const [title, copy] = cells(line);
      return title ? { title, copy: copy ?? "" } : null;
    })
    .filter((item): item is Principle => Boolean(item));
}

export function footerToText(columns: FooterColumn[]) {
  return columns
    .map((column) =>
      [column.title, ...column.links.map((link) => `${link.label} | ${link.href}`)].join(
        "\n",
      ),
    )
    .join("\n\n");
}

export function footerFromText(value: string): FooterColumn[] {
  return value
    .split(/\r?\n\s*\r?\n/)
    .map((block) => {
      const blockLines = lines(block);
      const [title, ...linkLines] = blockLines;
      if (!title) return null;
      const links = linkLines
        .map((line) => {
          const [label, href] = cells(line);
          return label && href ? { label, href } : null;
        })
        .filter((link): link is CmsLink => Boolean(link));
      return { title, links };
    })
    .filter((column): column is FooterColumn => Boolean(column));
}

export function exploreToText(cards: ExploreCard[]) {
  return cards
    .map((card) => `${card.tag} | ${card.title} | ${card.copy} | ${card.href}`)
    .join("\n");
}

export function exploreFromText(value: string): ExploreCard[] {
  return lines(value)
    .map((line) => {
      const [tag, title, copy, href] = cells(line);
      return title
        ? { tag: tag ?? "", title, copy: copy ?? "", href: href ?? "" }
        : null;
    })
    .filter((card): card is ExploreCard => Boolean(card));
}

export function standardsToText(standards: Standard[]) {
  return standards
    .map((item) =>
      [item.title, item.copy, item.href || ""].join(" | ").replace(/\s*\|\s*$/, ""),
    )
    .join("\n");
}

export function standardsFromText(value: string): Standard[] {
  return lines(value)
    .map((line) => {
      const [title, copy, href] = cells(line);
      return title
        ? {
            title,
            copy: copy ?? "",
            ...(href ? { href } : {}),
          }
        : null;
    })
    .filter((item): item is Standard => Boolean(item));
}

export function resolveDirectoryHref(
  href: string,
  targets: Record<string, string>,
) {
  return targets[href] ?? href;
}


export type DirectoryCarouselConfig = {
  eyebrow: string;
  title: string;
  lead: string;
  journalSlugs: string[];
};

export const DEFAULT_DIRECTORY_CAROUSELS: DirectoryCarouselConfig[] = [];

export function parseDirectoryCarousels(value: string | null | undefined): DirectoryCarouselConfig[] {
  try {
    const parsed = JSON.parse(value || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        const r = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
        if (!r) return null;
        const journalSlugs = Array.isArray(r.journalSlugs) ? r.journalSlugs.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];
        return {
          eyebrow: typeof r.eyebrow === "string" ? r.eyebrow : "",
          title: typeof r.title === "string" ? r.title : "",
          lead: typeof r.lead === "string" ? r.lead : "",
          journalSlugs,
        };
      })
      .filter((v): v is DirectoryCarouselConfig => Boolean(v && (v.title || v.eyebrow || v.lead || v.journalSlugs.length)));
  } catch {
    return [];
  }
}

export function directoryCarouselsToText(items: DirectoryCarouselConfig[]) {
  return JSON.stringify(items, null, 2);
}
