import { db } from "@/lib/db";
import { parseImageItems } from "@/lib/image-url";

export type MediaUsage = { label: string; href: string };

export type MediaAsset = {
  key: string;
  name: string;
  size: number;
  updatedAt: Date;
  usage: MediaUsage[];
};

function add(
  usage: Map<string, MediaUsage[]>,
  key: string | null | undefined,
  entry: MediaUsage,
) {
  if (!key || !key.startsWith("media/")) return;
  const existing = usage.get(key) ?? [];
  existing.push(entry);
  usage.set(key, existing);
}

export async function getMediaUsage() {
  const usage = new Map<string, MediaUsage[]>();
  const [publisher, journals, editorial, issues] = await Promise.all([
    db.publisher.findFirst({ orderBy: { createdAt: "asc" } }),
    db.journal.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        coverUrl: true,
        heroImages: true,
      },
    }),
    db.editorialMember.findMany({
      select: {
        name: true,
        photoUrl: true,
        journal: { select: { name: true, slug: true } },
      },
    }),
    db.issue.findMany({
      select: {
        title: true,
        coverUrl: true,
        journal: { select: { name: true, slug: true } },
      },
    }),
  ]);

  if (publisher) {
    add(usage, publisher.logoUrl, {
      label: "Publisher logo",
      href: "/admin/publisher",
    });
    add(usage, publisher.ogImage, {
      label: "Directory social image",
      href: "/admin/directory",
    });
    for (const image of parseImageItems(publisher.heroImages)) {
      add(usage, image.key, {
        label: "Directory hero",
        href: "/admin/directory",
      });
    }
  }

  for (const journal of journals) {
    add(usage, journal.logoUrl, {
      label: `${journal.name} logo`,
      href: `/admin/journals/${journal.slug}`,
    });
    add(usage, journal.coverUrl, {
      label: `${journal.name} cover`,
      href: `/admin/journals/${journal.slug}`,
    });
    for (const image of parseImageItems(journal.heroImages)) {
      add(usage, image.key, {
        label: `${journal.name} hero`,
        href: `/admin/journals/${journal.slug}`,
      });
    }
  }

  for (const member of editorial) {
    add(usage, member.photoUrl, {
      label: `${member.name} — ${member.journal.name}`,
      href: `/admin/journals/${member.journal.slug}/editorial`,
    });
  }

  for (const issue of issues) {
    add(usage, issue.coverUrl, {
      label: `${issue.title} — ${issue.journal.name}`,
      href: `/admin/journals/${issue.journal.slug}/issues`,
    });
  }

  return usage;
}
