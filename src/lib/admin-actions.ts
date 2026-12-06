"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { requireJournalAccess, requireStaff, writeAudit } from "./admin";
import { PAYMENT_CURRENCIES } from "./payments";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function optional(formData: FormData, key: string) {
  const value = text(formData, key);
  return value || null;
}

function flag(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function integer(formData: FormData, key: string, fallback = 0) {
  const value = Number.parseInt(text(formData, key), 10);
  return Number.isFinite(value) ? value : fallback;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function journalBack(
  slug: string,
  section: string,
  params: Record<string, string>,
): never {
  const search = new URLSearchParams(params).toString();
  redirect(`/admin/journals/${slug}${section}${search ? `?${search}` : ""}`);
}

function refreshJournal(slug: string) {
  revalidatePath("/");
  revalidatePath(`/journals/${slug}`, "layout");
  revalidatePath(`/admin/journals/${slug}`, "layout");
}

export async function updatePublisherSettings(formData: FormData) {
  const user = await requireStaff();
  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });

  if (!publisher) {
    redirect("/admin?error=Publisher%20record%20not%20found.");
  }

  const name = text(formData, "name");
  if (!name) {
    redirect("/admin/publisher?error=Publisher%20name%20is%20required.");
  }

  await db.publisher.update({
    where: { id: publisher.id },
    data: {
      name,
      description: text(formData, "description"),
      logoUrl: optional(formData, "logoUrl"),
      websiteUrl: optional(formData, "websiteUrl"),
      contactEmail: optional(formData, "contactEmail"),
      primaryColor: text(formData, "primaryColor") || "#172b4d",
      accentColor: text(formData, "accentColor") || "#c5a45e",
      footerText: text(formData, "footerText"),
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "publisher.updated",
    entityType: "Publisher",
    entityId: publisher.id,
    summary: "Publisher settings updated",
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/publisher");
  redirect("/admin/publisher?saved=1");
}

export async function updateJournalSettings(formData: FormData) {
  const currentSlug = text(formData, "slug");
  const { user, journal } = await requireJournalAccess(currentSlug);

  const name = text(formData, "name");
  const newSlug = slugify(text(formData, "slug"));
  const subdomain = slugify(text(formData, "subdomain"));
  const apcRaw = text(formData, "apcAmount");
  const apcAmount = apcRaw ? Math.round(Number(apcRaw) * 100) : null;
  const apcCurrency = text(formData, "apcCurrency").toUpperCase() || "USD";
  const callForPapersDeadlineRaw = text(formData, "callForPapersDeadline");
  const callForPapersDeadline = callForPapersDeadlineRaw
    ? new Date(`${callForPapersDeadlineRaw}T00:00:00`)
    : null;

  if (!name || !newSlug || !subdomain) {
    journalBack(journal.slug, "", {
      error: "Journal name, slug, and subdomain are required.",
    });
  }

  if (apcRaw && (!Number.isFinite(Number(apcRaw)) || Number(apcRaw) < 0)) {
    journalBack(journal.slug, "", {
      error: "The article processing charge must be a positive amount.",
    });
  }

  if (!PAYMENT_CURRENCIES.includes(apcCurrency)) {
    journalBack(journal.slug, "", {
      error: "Choose a supported article processing charge currency.",
    });
  }

  if (
    callForPapersDeadlineRaw &&
    Number.isNaN(callForPapersDeadline?.getTime() ?? Number.NaN)
  ) {
    journalBack(journal.slug, "", {
      error: "Enter a valid deadline for the call for papers.",
    });
  }

  try {
    await db.journal.update({
      where: { id: journal.id },
      data: {
        name,
        shortName: text(formData, "shortName"),
        coverTitle: text(formData, "coverTitle"),
        slug: newSlug,
        subdomain,
        tagline: text(formData, "tagline"),
        description: text(formData, "description"),
        issn: optional(formData, "issn"),
        eissn: optional(formData, "eissn"),
        discipline: text(formData, "discipline"),
        frequency: optional(formData, "frequency"),
        accessModel: optional(formData, "accessModel"),
        peerReviewModel: optional(formData, "peerReviewModel"),
        contactEmail: optional(formData, "contactEmail"),
        submissionEmail: optional(formData, "submissionEmail"),
        heroKicker: text(formData, "heroKicker"),
        heroTitle: text(formData, "heroTitle"),
        heroSubtitle: text(formData, "heroSubtitle"),
        accentColor: text(formData, "accentColor") || "#c5a45e",
        backgroundColor: text(formData, "backgroundColor") || "#172b4d",
        apcAmount,
        apcCurrency,
        apcDescription: text(formData, "apcDescription"),
        callForPapersTitle: text(formData, "callForPapersTitle"),
        callForPapersSummary: text(formData, "callForPapersSummary"),
        callForPapersDeadline,
        callForPapersUrl: optional(formData, "callForPapersUrl"),
        callForPapersActive: flag(formData, "callForPapersActive"),
        logoUrl: optional(formData, "logoUrl"),
        coverUrl: optional(formData, "coverUrl"),
        isPublished: flag(formData, "isPublished"),
        isFeatured: flag(formData, "isFeatured"),
        sortOrder: integer(formData, "sortOrder"),
      },
    });
  } catch {
    journalBack(journal.slug, "", {
      error: "That slug or subdomain is already in use.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.updated",
    entityType: "Journal",
    entityId: journal.id,
    summary: `Journal settings updated for ${name}`,
  });

  refreshJournal(journal.slug);
  if (newSlug !== journal.slug) refreshJournal(newSlug);
  redirect(`/admin/journals/${newSlug}?saved=1`);
}

export async function createJournalPage(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const title = text(formData, "title");
  const pageSlug = slugify(text(formData, "pageSlug") || title);

  if (!title || !pageSlug) {
    journalBack(journal.slug, "/pages", {
      error: "Page title and slug are required.",
    });
  }

  let pageId: string;
  try {
    const page = await db.journalPage.create({
      data: {
        journalId: journal.id,
        title,
        slug: pageSlug,
        excerpt: text(formData, "excerpt"),
        body: text(formData, "body"),
        sortOrder: integer(formData, "sortOrder"),
        isVisible: flag(formData, "isVisible"),
      },
    });
    pageId = page.id;
  } catch {
    journalBack(journal.slug, "/pages", {
      error: "A page with that slug already exists.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.created",
    entityType: "JournalPage",
    entityId: pageId,
    summary: `Page created: ${title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${pageId}?saved=1`);
}

export async function updateJournalPage(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const { user, journal } = await requireJournalAccess(slug);

  const page = await db.journalPage.findFirst({
    where: { id: pageId, journalId: journal.id },
  });
  if (!page) {
    journalBack(journal.slug, "/pages", { error: "Page not found." });
  }

  const title = text(formData, "title");
  const pageSlug = slugify(text(formData, "pageSlug") || title);

  if (!title || !pageSlug) {
    journalBack(journal.slug, `/pages/${pageId}`, {
      error: "Page title and slug are required.",
    });
  }

  try {
    await db.journalPage.update({
      where: { id: page.id },
      data: {
        title,
        slug: pageSlug,
        excerpt: text(formData, "excerpt"),
        body: text(formData, "body"),
        sortOrder: integer(formData, "sortOrder"),
        isVisible: flag(formData, "isVisible"),
      },
    });
  } catch {
    journalBack(journal.slug, `/pages/${pageId}`, {
      error: "A page with that slug already exists.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.updated",
    entityType: "JournalPage",
    entityId: page.id,
    summary: `Page updated: ${title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${page.id}?saved=1`);
}

export async function deleteJournalPage(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const { user, journal } = await requireJournalAccess(slug);

  const page = await db.journalPage.findFirst({
    where: { id: pageId, journalId: journal.id },
  });
  if (!page) {
    journalBack(journal.slug, "/pages", { error: "Page not found." });
  }

  await db.journalPage.delete({ where: { id: page.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.deleted",
    entityType: "JournalPage",
    entityId: page.id,
    summary: `Page deleted: ${page.title}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/pages", { saved: "Page deleted." });
}

export async function updateNavigation(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const items = await db.navigationItem.findMany({
    where: { journalId: journal.id },
    select: { id: true },
  });

  for (const item of items) {
    const label = text(formData, `label:${item.id}`);
    const href = text(formData, `href:${item.id}`);
    if (!label || !href) continue;

    await db.navigationItem.update({
      where: { id: item.id },
      data: {
        label,
        href,
        sortOrder: integer(formData, `sortOrder:${item.id}`),
        isVisible: flag(formData, `visible:${item.id}`),
        isExternal: flag(formData, `external:${item.id}`),
      },
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "navigation.updated",
    entityType: "NavigationItem",
    entityId: journal.id,
    summary: "Journal navigation updated",
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/navigation", { saved: "Navigation saved." });
}

export async function createNavigationItem(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const label = text(formData, "label");
  const href = text(formData, "href");

  if (!label || !href) {
    journalBack(journal.slug, "/navigation", {
      error: "Navigation label and destination are required.",
    });
  }

  const item = await db.navigationItem.create({
    data: {
      journalId: journal.id,
      label,
      href,
      sortOrder: integer(formData, "sortOrder"),
      isVisible: flag(formData, "isVisible"),
      isExternal: flag(formData, "isExternal"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "navigation.created",
    entityType: "NavigationItem",
    entityId: item.id,
    summary: `Navigation item created: ${label}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/navigation", { saved: "Navigation item added." });
}

export async function deleteNavigationItem(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const itemId = text(formData, "itemId");
  const { user, journal } = await requireJournalAccess(slug);

  const item = await db.navigationItem.findFirst({
    where: { id: itemId, journalId: journal.id },
  });
  if (!item) {
    journalBack(journal.slug, "/navigation", { error: "Navigation item not found." });
  }

  await db.navigationItem.delete({ where: { id: item.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "navigation.deleted",
    entityType: "NavigationItem",
    entityId: item.id,
    summary: `Navigation item deleted: ${item.label}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/navigation", { saved: "Navigation item deleted." });
}

export async function createEditorialMember(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const name = text(formData, "name");
  const role = text(formData, "role");

  if (!name || !role) {
    journalBack(journal.slug, "/editorial", {
      error: "Editorial member name and role are required.",
    });
  }

  const member = await db.editorialMember.create({
    data: {
      journalId: journal.id,
      name,
      role,
      affiliation: text(formData, "affiliation"),
      bio: text(formData, "bio"),
      email: optional(formData, "email"),
      photoUrl: optional(formData, "photoUrl"),
      sortOrder: integer(formData, "sortOrder"),
      isVisible: flag(formData, "isVisible"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "editorial.created",
    entityType: "EditorialMember",
    entityId: member.id,
    summary: `Editorial member added: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/editorial", { saved: "Editorial member added." });
}

export async function updateEditorialMember(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const memberId = text(formData, "memberId");
  const { user, journal } = await requireJournalAccess(slug);

  const member = await db.editorialMember.findFirst({
    where: { id: memberId, journalId: journal.id },
  });
  if (!member) {
    journalBack(journal.slug, "/editorial", { error: "Editorial member not found." });
  }

  const name = text(formData, "name");
  const role = text(formData, "role");
  if (!name || !role) {
    journalBack(journal.slug, "/editorial", {
      error: "Editorial member name and role are required.",
    });
  }

  await db.editorialMember.update({
    where: { id: member.id },
    data: {
      name,
      role,
      affiliation: text(formData, "affiliation"),
      bio: text(formData, "bio"),
      email: optional(formData, "email"),
      photoUrl: optional(formData, "photoUrl"),
      sortOrder: integer(formData, "sortOrder"),
      isVisible: flag(formData, "isVisible"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "editorial.updated",
    entityType: "EditorialMember",
    entityId: member.id,
    summary: `Editorial member updated: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/editorial", { saved: "Editorial member saved." });
}

export async function deleteEditorialMember(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const memberId = text(formData, "memberId");
  const { user, journal } = await requireJournalAccess(slug);

  const member = await db.editorialMember.findFirst({
    where: { id: memberId, journalId: journal.id },
  });
  if (!member) {
    journalBack(journal.slug, "/editorial", { error: "Editorial member not found." });
  }

  await db.editorialMember.delete({ where: { id: member.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "editorial.deleted",
    entityType: "EditorialMember",
    entityId: member.id,
    summary: `Editorial member deleted: ${member.name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/editorial", { saved: "Editorial member deleted." });
}
