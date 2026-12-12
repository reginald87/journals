"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { JournalMemberRole, PageBlockKind } from "@prisma/client";
import { db } from "./db";
import { requireJournalAccess, requirePublisherAdmin, requireStaff, writeAudit } from "./admin";
import { PAYMENT_CURRENCIES } from "./payments";
import {
  appendImageItems,
  imageFiles,
  imageItemsJson,
  parseImageItems,
  saveImageFile,
} from "./media";
import {
  footerFromText,
  exploreFromText,
  lines,
  linksFromText,
  pathwaysFromText,
  principlesFromText,
  publishCardsFromText,
  standardsFromText,
} from "./cms-content";

function uploadMessage(error: unknown) {
  return error instanceof Error ? error.message : "Image upload failed.";
}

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

function percent(formData: FormData, key: string, fallback = 50) {
  const value = Number.parseInt(text(formData, key), 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, value));
}

function applyImageMeta(
  formData: FormData,
  items: ReturnType<typeof parseImageItems>,
  editableCount: number,
) {
  return items.map((item, index) => {
    if (index >= editableCount) return item;
    return {
      ...item,
      alt: text(formData, `alt:${index}`),
      caption: text(formData, `caption:${index}`),
      focalX: percent(formData, `focalX:${index}`),
      focalY: percent(formData, `focalY:${index}`),
    };
  });
}

function libraryKeys(formData: FormData, field: string) {
  return formData
    .getAll(field)
    .map((value) => String(value))
    .filter((value) => value.startsWith("media/"));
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

  let logoUrl = publisher.logoUrl;
  if (flag(formData, "removeLogo")) logoUrl = null;
  const [logoFile] = imageFiles(formData, "logoFile");
  if (logoFile) {
    try {
      logoUrl = await saveImageFile(
        logoFile,
        "media/publishers",
        publisher.id,
        "logo",
      );
    } catch (error) {
      redirect(`/admin/publisher?error=${encodeURIComponent(uploadMessage(error))}`);
    }
  }

  let faviconUrl = (publisher as { faviconUrl?: string | null }).faviconUrl ?? null;
  if (flag(formData, "removeFavicon")) faviconUrl = null;
  const [faviconFile] = imageFiles(formData, "faviconFile");
  if (faviconFile) {
    try {
      faviconUrl = await saveImageFile(
        faviconFile,
        "media/publishers",
        publisher.id,
        "favicon",
      );
    } catch (error) {
      redirect(`/admin/publisher?error=${encodeURIComponent(uploadMessage(error))}`);
    }
  }

  await db.publisher.update({
    where: { id: publisher.id },
    data: {
      name,
      description: text(formData, "description"),
      logoUrl,
      faviconUrl,
      websiteUrl: optional(formData, "websiteUrl"),
      contactEmail: optional(formData, "contactEmail"),
      primaryColor: text(formData, "primaryColor") || "#172b4d",
      accentColor: text(formData, "accentColor") || "#c5a45e",
      footerText: text(formData, "footerText"),
    } as Record<string, unknown>,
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

export async function updateDirectorySettings(formData: FormData) {
  const user = await requireStaff();
  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });

  if (!publisher) {
    redirect("/admin?error=Publisher%20record%20not%20found.");
  }

  const editableCount = parseImageItems(publisher.heroImages).length;
  let heroImages = parseImageItems(publisher.heroImages);
  try {
    heroImages = await appendImageItems(
      formData,
      "heroFiles",
      heroImages,
      "media/publishers",
      publisher.id,
      "hero",
    );
  } catch (error) {
    redirect(`/admin/directory?error=${encodeURIComponent(uploadMessage(error))}`);
  }

  for (const key of libraryKeys(formData, "heroLibraryKeys")) {
    if (heroImages.some((image) => image.key === key)) continue;
    heroImages.push({
      key,
      alt: "",
      caption: "",
      focalX: 50,
      focalY: 50,
    });
  }
  heroImages = applyImageMeta(formData, heroImages, editableCount);

  let ogImage = publisher.ogImage;
  if (flag(formData, "removeOgImage")) ogImage = null;
  const [ogImageFile] = imageFiles(formData, "ogImageFile");
  if (ogImageFile) {
    try {
      ogImage = await saveImageFile(
        ogImageFile,
        "media/publishers",
        publisher.id,
        "social",
      );
    } catch (error) {
      redirect(`/admin/directory?error=${encodeURIComponent(uploadMessage(error))}`);
    }
  }

  await db.publisher.update({
    where: { id: publisher.id },
    data: {
      heroKicker: text(formData, "heroKicker"),
      heroTitle: text(formData, "heroTitle"),
      heroLead: text(formData, "heroLead"),
      heroImages: imageItemsJson(heroImages),
      heroInterval: integer(formData, "heroInterval", 6000),
      seoTitle: text(formData, "seoTitle"),
      seoDescription: text(formData, "seoDescription"),
      ogImage,
      utilityTagline: text(formData, "utilityTagline"),
      utilityLinks: JSON.stringify(linksFromText(text(formData, "utilityLinks"))),
      pathwayCards: JSON.stringify(pathwaysFromText(text(formData, "pathwayCards"))),
      publishIntro: text(formData, "publishIntro"),
      publishCards: JSON.stringify(publishCardsFromText(text(formData, "publishCards"))),
      aboutIntro: text(formData, "aboutIntro"),
      principles: JSON.stringify(principlesFromText(text(formData, "principles"))),
      footerColumns: JSON.stringify(footerFromText(text(formData, "footerColumns"))),
      footerNote: text(formData, "footerNote"),
      featuredCarousels: (() => {
        const count = Math.max(0, Math.min(8, integer(formData, "carouselCount", 0)));
        const items = [];
        for (let i = 0; i < count; i++) {
          const eyebrow = text(formData, `carousel_${i}_eyebrow`);
          const title = text(formData, `carousel_${i}_title`);
          const lead = text(formData, `carousel_${i}_lead`);
          const journalSlugs = formData.getAll(`carousel_${i}_journals`).map(String).map((v) => v.trim()).filter(Boolean);
          if (eyebrow || title || lead || journalSlugs.length) items.push({ eyebrow, title, lead, journalSlugs });
        }
        return JSON.stringify(items);
      })(),
      showFeatured: flag(formData, "showFeatured"),
      showSubjects: flag(formData, "showSubjects"),
      showCatalogue: flag(formData, "showCatalogue"),
      showLatest: flag(formData, "showLatest"),
      showOpenCalls: flag(formData, "showOpenCalls"),
      showPublish: flag(formData, "showPublish"),
      showAbout: flag(formData, "showAbout"),
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "publisher.directoryUpdated",
    entityType: "Publisher",
    entityId: publisher.id,
    summary: "Directory homepage updated",
  });

  revalidatePath("/");
  revalidatePath("/admin/directory");
  redirect("/admin/directory?saved=1");
}

export async function removePublisherHeroImage(formData: FormData) {
  const user = await requireStaff();
  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });

  if (!publisher) {
    redirect("/admin?error=Publisher%20record%20not%20found.");
  }

  const index = integer(formData, "index", -1);
  const heroImages = parseImageItems(publisher.heroImages);
  if (index >= 0 && index < heroImages.length) {
    heroImages.splice(index, 1);
  }

  await db.publisher.update({
    where: { id: publisher.id },
    data: { heroImages: imageItemsJson(heroImages) },
  });

  await writeAudit({
    actorId: user.id,
    action: "publisher.heroImageRemoved",
    entityType: "Publisher",
    entityId: publisher.id,
    summary: "Directory hero image removed",
  });

  revalidatePath("/");
  revalidatePath("/admin/directory");
  redirect("/admin/directory?saved=1");
}

export async function movePublisherHeroImage(formData: FormData) {
  const user = await requireStaff();
  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });

  if (!publisher) {
    redirect("/admin?error=Publisher%20record%20not%20found.");
  }

  const move = text(formData, "move");
  const [moveIndex, moveDirection] = move.split(":");
  const index = move
    ? Number.parseInt(moveIndex, 10)
    : integer(formData, "index", -1);
  const direction = move ? moveDirection : text(formData, "direction");
  const heroImages = parseImageItems(publisher.heroImages);
  const target = direction === "up" ? index - 1 : index + 1;

  if (
    index >= 0 &&
    index < heroImages.length &&
    target >= 0 &&
    target < heroImages.length
  ) {
    [heroImages[index], heroImages[target]] = [
      heroImages[target],
      heroImages[index],
    ];
    await db.publisher.update({
      where: { id: publisher.id },
      data: { heroImages: imageItemsJson(heroImages) },
    });
    await writeAudit({
      actorId: user.id,
      action: "publisher.heroImageMoved",
      entityType: "Publisher",
      entityId: publisher.id,
      summary: `Directory hero image moved ${direction}`,
    });
  }

  revalidatePath("/");
  revalidatePath("/admin/directory");
  redirect("/admin/directory?saved=1");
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

  let logoUrl = journal.logoUrl;
  if (flag(formData, "removeLogo")) logoUrl = null;
  const [logoFile] = imageFiles(formData, "logoFile");
  if (logoFile) {
    try {
      logoUrl = await saveImageFile(
        logoFile,
        "media/journals",
        journal.id,
        "logo",
      );
    } catch (error) {
      journalBack(journal.slug, "", { error: uploadMessage(error) });
    }
  }

  let coverUrl = journal.coverUrl;
  if (flag(formData, "removeCover")) coverUrl = null;
  const [coverFile] = imageFiles(formData, "coverFile");
  if (coverFile) {
    try {
      coverUrl = await saveImageFile(
        coverFile,
        "media/journals",
        journal.id,
        "cover",
      );
    } catch (error) {
      journalBack(journal.slug, "", { error: uploadMessage(error) });
    }
  }

  const editableCount = parseImageItems(journal.heroImages).length;
  let heroImages = parseImageItems(journal.heroImages);
  try {
    heroImages = await appendImageItems(
      formData,
      "heroFiles",
      heroImages,
      "media/journals",
      journal.id,
      "hero",
    );
  } catch (error) {
    journalBack(journal.slug, "", { error: uploadMessage(error) });
  }

  for (const key of libraryKeys(formData, "heroLibraryKeys")) {
    if (heroImages.some((image) => image.key === key)) continue;
    heroImages.push({
      key,
      alt: "",
      caption: "",
      focalX: 50,
      focalY: 50,
    });
  }
  heroImages = applyImageMeta(formData, heroImages, editableCount);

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
        reviewTimeline: text(formData, "reviewTimeline"),
        indexingNote: text(formData, "indexingNote"),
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
        heroImages: imageItemsJson(heroImages),
        heroInterval: integer(formData, "heroInterval", 6000),
        toplineNote: text(formData, "toplineNote"),
        heroMetrics: JSON.stringify(lines(text(formData, "heroMetrics"))),
        exploreCards: JSON.stringify(exploreFromText(text(formData, "exploreCards"))),
        standards: JSON.stringify(standardsFromText(text(formData, "standards"))),
        footerColumns: JSON.stringify(footerFromText(text(formData, "footerColumns"))),
        footerNote: text(formData, "footerNote"),
        logoUrl,
        coverUrl,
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

export async function removeJournalHeroImage(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const index = integer(formData, "index", -1);
  const heroImages = parseImageItems(journal.heroImages);

  if (index >= 0 && index < heroImages.length) {
    heroImages.splice(index, 1);
  }

  await db.journal.update({
    where: { id: journal.id },
    data: { heroImages: imageItemsJson(heroImages) },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.heroImageRemoved",
    entityType: "Journal",
    entityId: journal.id,
    summary: `Hero image removed for ${journal.name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "", { saved: "Hero image removed." });
}

export async function moveJournalHeroImage(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const move = text(formData, "move");
  const [moveIndex, moveDirection] = move.split(":");
  const index = move
    ? Number.parseInt(moveIndex, 10)
    : integer(formData, "index", -1);
  const direction = move ? moveDirection : text(formData, "direction");
  const heroImages = parseImageItems(journal.heroImages);
  const target = direction === "up" ? index - 1 : index + 1;

  if (
    index >= 0 &&
    index < heroImages.length &&
    target >= 0 &&
    target < heroImages.length
  ) {
    [heroImages[index], heroImages[target]] = [
      heroImages[target],
      heroImages[index],
    ];
    await db.journal.update({
      where: { id: journal.id },
      data: { heroImages: imageItemsJson(heroImages) },
    });
    await writeAudit({
      journalId: journal.id,
      actorId: user.id,
      action: "journal.heroImageMoved",
      entityType: "Journal",
      entityId: journal.id,
      summary: `Hero image moved ${direction} for ${journal.name}`,
    });
  }

  refreshJournal(journal.slug);
  journalBack(journal.slug, "", { saved: "Hero image order updated." });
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

  let photoUrl: string | null = null;
  const [photoFile] = imageFiles(formData, "photoFile");
  if (photoFile) {
    try {
      photoUrl = await saveImageFile(
        photoFile,
        "media/journals",
        journal.id,
        "editorial",
      );
    } catch (error) {
      journalBack(journal.slug, "/editorial", { error: uploadMessage(error) });
    }
  }

  const member = await db.editorialMember.create({
    data: {
      journalId: journal.id,
      name,
      role,
      affiliation: text(formData, "affiliation"),
      bio: text(formData, "bio"),
      email: optional(formData, "email"),
      photoUrl,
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

  let photoUrl = member.photoUrl;
  if (flag(formData, "removePhoto")) photoUrl = null;
  const [photoFile] = imageFiles(formData, "photoFile");
  if (photoFile) {
    try {
      photoUrl = await saveImageFile(
        photoFile,
        "media/journals",
        journal.id,
        "editorial",
      );
    } catch (error) {
      journalBack(journal.slug, "/editorial", { error: uploadMessage(error) });
    }
  }

  await db.editorialMember.update({
    where: { id: member.id },
    data: {
      name,
      role,
      affiliation: text(formData, "affiliation"),
      bio: text(formData, "bio"),
      email: optional(formData, "email"),
      photoUrl,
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

const JOURNAL_MEMBER_ROLES = ["MANAGER", "EDITOR", "SECTION_EDITOR", "REVIEWER", "AUTHOR"] as const;

function memberRole(value: string): JournalMemberRole {
  if ((JOURNAL_MEMBER_ROLES as readonly string[]).includes(value)) {
    return value as JournalMemberRole;
  }
  return "AUTHOR";
}

export async function createJournal(formData: FormData) {
  const user = await requirePublisherAdmin();
  const publisher = await db.publisher.findFirst({ orderBy: { createdAt: "asc" } });
  if (!publisher) redirect("/admin?error=Publisher%20record%20not%20found.");

  const name = text(formData, "name");
  const slug = slugify(text(formData, "slug") || name);
  const subdomain = slugify(text(formData, "subdomain") || slug);
  const shortName = text(formData, "shortName");
  const discipline = text(formData, "discipline");

  if (!name || !slug || !subdomain) {
    redirect("/admin/journals/new?error=Name%2C%20slug%2C%20and%20subdomain%20are%20required.");
  }

  let journal;
  try {
    journal = await db.journal.create({
      data: {
        publisherId: publisher.id,
        name,
        shortName,
        slug,
        subdomain,
        tagline: text(formData, "tagline"),
        description: text(formData, "description"),
        discipline,
        contactEmail: optional(formData, "contactEmail"),
        heroKicker: text(formData, "heroKicker") || "Scholarly research",
        heroTitle: text(formData, "heroTitle"),
        heroSubtitle: text(formData, "heroSubtitle"),
        accentColor: text(formData, "accentColor") || "#c5a45e",
        backgroundColor: text(formData, "backgroundColor") || "#172b4d",
        isPublished: false,
        isFeatured: false,
        sortOrder: integer(formData, "sortOrder"),
      },
    });
  } catch {
    redirect("/admin/journals/new?error=That%20slug%20or%20subdomain%20is%20already%20in%20use.");
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.created",
    entityType: "Journal",
    entityId: journal.id,
    summary: `Journal created: ${name}`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  redirect(`/admin/journals/${journal.slug}?saved=1`);
}

export async function cloneJournal(formData: FormData) {
  const user = await requirePublisherAdmin();
  const sourceSlug = text(formData, "sourceSlug");
  const source = await db.journal.findUnique({ where: { slug: sourceSlug } });
  if (!source) redirect("/admin/journals/new?error=Source%20journal%20not%20found.");

  const name = text(formData, "name") || `${source.name} (copy)`;
  const slug = slugify(text(formData, "slug") || `${source.slug}-copy`);
  const subdomain = slugify(text(formData, "subdomain") || `${source.subdomain}-copy`);

  if (!name || !slug || !subdomain) {
    redirect("/admin/journals/new?error=Name%2C%20slug%2C%20and%20subdomain%20are%20required.");
  }

  let journal;
  try {
    journal = await db.journal.create({
      data: {
        publisherId: source.publisherId,
        name,
        shortName: source.shortName,
        coverTitle: source.coverTitle,
        slug,
        subdomain,
        tagline: source.tagline,
        description: source.description,
        issn: null,
        eissn: null,
        discipline: source.discipline,
        frequency: source.frequency,
        accessModel: source.accessModel,
        peerReviewModel: source.peerReviewModel,
        reviewTimeline: source.reviewTimeline,
        indexingNote: source.indexingNote,
        contactEmail: source.contactEmail,
        submissionEmail: source.submissionEmail,
        heroKicker: source.heroKicker,
        heroTitle: source.heroTitle,
        heroSubtitle: source.heroSubtitle,
        accentColor: source.accentColor,
        backgroundColor: source.backgroundColor,
        apcAmount: source.apcAmount,
        apcCurrency: source.apcCurrency,
        apcDescription: source.apcDescription,
        callForPapersTitle: "",
        callForPapersSummary: "",
        callForPapersDeadline: null,
        callForPapersUrl: null,
        callForPapersActive: false,
        heroImages: source.heroImages,
        heroInterval: source.heroInterval,
        toplineNote: source.toplineNote,
        heroMetrics: source.heroMetrics,
        exploreCards: source.exploreCards,
        standards: source.standards,
        footerColumns: source.footerColumns,
        footerNote: source.footerNote,
        logoUrl: source.logoUrl,
        coverUrl: source.coverUrl,
        isPublished: false,
        isFeatured: false,
        sortOrder: source.sortOrder + 1,
      },
    });
  } catch {
    redirect("/admin/journals/new?error=That%20slug%20or%20subdomain%20is%20already%20in%20use.");
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.cloned",
    entityType: "Journal",
    entityId: journal.id,
    summary: `Journal cloned from ${source.name} as ${name}`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  redirect(`/admin/journals/${journal.slug}?saved=1`);
}

export async function deleteJournal(formData: FormData) {
  const user = await requirePublisherAdmin();
  const slug = text(formData, "journalSlug");
  const journal = await db.journal.findUnique({ where: { slug } });
  if (!journal) redirect("/admin?error=Journal%20not%20found.");

  await db.journal.delete({ where: { id: journal.id } });

  await writeAudit({
    actorId: user.id,
    action: "journal.deleted",
    entityType: "Journal",
    entityId: journal.id,
    summary: `Journal deleted: ${journal.name}`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  redirect("/admin?saved=1");
}

export async function createJournalMember(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const email = text(formData, "email").toLowerCase();
  const role = memberRole(text(formData, "role"));
  const title = text(formData, "title");

  if (!email) {
    journalBack(journal.slug, "/team", { error: "Member email is required." });
  }

  const targetUser = await db.user.findUnique({ where: { email } });
  if (!targetUser) {
    journalBack(journal.slug, "/team", { error: "No user account found for that email." });
  }

  await db.journalMember.upsert({
    where: { journalId_userId: { journalId: journal.id, userId: targetUser.id } },
    create: {
      journalId: journal.id,
      userId: targetUser.id,
      role,
      title,
      isActive: flag(formData, "isActive"),
    },
    update: { role, title, isActive: flag(formData, "isActive") },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.memberSaved",
    entityType: "JournalMember",
    entityId: `${journal.id}:${targetUser.id}`,
    summary: `Journal member saved: ${email} (${role})`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/team", { saved: "Journal member saved." });
}

export async function deleteJournalMember(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const userId = text(formData, "userId");
  const { user, journal } = await requireJournalAccess(slug);

  const member = await db.journalMember.findUnique({
    where: { journalId_userId: { journalId: journal.id, userId } },
    include: { user: { select: { email: true } } },
  });
  if (!member) {
    journalBack(journal.slug, "/team", { error: "Membership not found." });
  }

  await db.journalMember.delete({
    where: { journalId_userId: { journalId: journal.id, userId } },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "journal.memberDeleted",
    entityType: "JournalMember",
    entityId: `${journal.id}:${userId}`,
    summary: `Journal member removed: ${member.user.email}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/team", { saved: "Journal member removed." });
}

export async function reorderNavigation(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const orderRaw = text(formData, "order");
  let ids: string[] = [];
  try {
    const parsed = JSON.parse(orderRaw);
    if (Array.isArray(parsed)) ids = parsed.filter((v): v is string => typeof v === "string");
  } catch {
    journalBack(journal.slug, "/navigation", { error: "Invalid navigation order." });
  }

  const items = await db.navigationItem.findMany({
    where: { journalId: journal.id, parentId: null },
    select: { id: true },
  });
  const valid = new Set(items.map((item) => item.id));
  const ordered = ids.filter((id) => valid.has(id));
  for (const item of items) {
    if (!ordered.includes(item.id)) ordered.push(item.id);
  }

  await db.$transaction(
    ordered.map((id, index) =>
      db.navigationItem.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "navigation.reordered",
    entityType: "NavigationItem",
    entityId: journal.id,
    summary: "Journal navigation reordered",
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/navigation", { saved: "Navigation order saved." });
}

function blockKind(value: string): PageBlockKind {
  if (["RICH_TEXT", "CALLOUT", "CTA", "LINK_LIST", "IMAGE", "CAROUSEL"].includes(value)) {
    return value as PageBlockKind;
  }
  return "RICH_TEXT";
}

export async function createPageBlock(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const { user, journal } = await requireJournalAccess(slug);
  const page = await db.journalPage.findFirst({ where: { id: pageId, journalId: journal.id }, select: { id: true, title: true } });
  if (!page) journalBack(journal.slug, "/pages", { error: "Page not found." });

  const kind = blockKind(text(formData, "kind"));
  const count = await db.pageBlock.count({ where: { pageId: page.id } });
  const block = await db.pageBlock.create({
    data: {
      pageId: page.id,
      kind,
      heading: text(formData, "heading"),
      body: "",
      settings: JSON.stringify({}),
      sortOrder: count,
      isVisible: true,
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.blockCreated",
    entityType: "PageBlock",
    entityId: block.id,
    summary: `Page block added to ${page.title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${page.id}?saved=1#block-${block.id}`);
}

export async function updatePageBlock(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const blockId = text(formData, "blockId");
  const { user, journal } = await requireJournalAccess(slug);
  const block = await db.pageBlock.findFirst({
    where: { id: blockId, page: { id: pageId, journalId: journal.id } },
    include: { page: { select: { id: true, title: true } } },
  });
  if (!block) journalBack(journal.slug, `/pages/${pageId}`, { error: "Block not found." });

  let settings: Record<string, unknown> = {};
  try {
    settings = JSON.parse(block.settings || "{}");
  } catch {
    settings = {};
  }
  if (block.kind === "CTA") {
    settings = {
      ...settings,
      buttonLabel: text(formData, "buttonLabel"),
      buttonHref: text(formData, "buttonHref"),
    };
  } else if (block.kind === "CALLOUT") {
    settings = { ...settings, tone: text(formData, "tone") || "note" };
  } else if (block.kind === "LINK_LIST") {
    settings = { ...settings, links: linksFromText(text(formData, "links")) };
  } else if (block.kind === "IMAGE") {
    settings = {
      ...settings,
      imageKey: text(formData, "imageKey"),
      alt: text(formData, "alt"),
      caption: text(formData, "caption"),
    };
  } else if (block.kind === "CAROUSEL") {
    const images = text(formData, "images")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [key, alt = "", caption = ""] = line.split("|").map((v) => v.trim());
        return { key, alt, caption, focalX: 50, focalY: 35 };
      })
      .filter((item) => item.key);
    settings = {
      ...settings,
      images,
      interval: integer(formData, "interval", 6000),
    };
  }

  await db.pageBlock.update({
    where: { id: block.id },
    data: {
      heading: text(formData, "heading"),
      body: String(formData.get("body") ?? ""),
      settings: JSON.stringify(settings),
      sortOrder: integer(formData, "sortOrder", block.sortOrder),
      isVisible: flag(formData, "isVisible"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.blockUpdated",
    entityType: "PageBlock",
    entityId: block.id,
    summary: `Page block updated on ${block.page.title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${block.page.id}?saved=1#block-${block.id}`);
}

export async function deletePageBlock(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const blockId = text(formData, "blockId");
  const { user, journal } = await requireJournalAccess(slug);
  const block = await db.pageBlock.findFirst({
    where: { id: blockId, page: { id: pageId, journalId: journal.id } },
    include: { page: { select: { id: true, title: true } } },
  });
  if (!block) journalBack(journal.slug, `/pages/${pageId}`, { error: "Block not found." });

  await db.pageBlock.delete({ where: { id: block.id } });
  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.blockDeleted",
    entityType: "PageBlock",
    entityId: block.id,
    summary: `Page block deleted from ${block.page.title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${pageId}?saved=1`);
}

export async function reorderPageBlocks(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const pageId = text(formData, "pageId");
  const { user, journal } = await requireJournalAccess(slug);
  const page = await db.journalPage.findFirst({ where: { id: pageId, journalId: journal.id }, select: { id: true, title: true } });
  if (!page) journalBack(journal.slug, "/pages", { error: "Page not found." });

  let ids: string[] = [];
  try {
    const parsed = JSON.parse(text(formData, "order"));
    if (Array.isArray(parsed)) ids = parsed.filter((v): v is string => typeof v === "string");
  } catch {
    journalBack(journal.slug, `/pages/${pageId}`, { error: "Invalid block order." });
  }

  const blocks = await db.pageBlock.findMany({ where: { pageId: page.id }, select: { id: true } });
  const valid = new Set(blocks.map((b) => b.id));
  const ordered = ids.filter((id) => valid.has(id));
  for (const b of blocks) if (!ordered.includes(b.id)) ordered.push(b.id);

  await db.$transaction(ordered.map((id, index) => db.pageBlock.update({ where: { id }, data: { sortOrder: index } })));
  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "page.blocksReordered",
    entityType: "JournalPage",
    entityId: page.id,
    summary: `Page blocks reordered on ${page.title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/pages/${pageId}?saved=1`);
}
