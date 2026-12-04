import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db } from "./db";
import { getCurrentUser, isPublisherAdmin } from "./auth";

const journalAdminRoles = ["MANAGER", "EDITOR"] as const;

export const requireStaff = cache(async () => {
  const user = await getCurrentUser();
  if (!user || !user.role || user.role === "AUTHOR" || user.role === "REVIEWER") {
    redirect("/login?next=/admin");
  }
  return user;
});

export async function getAccessibleJournals() {
  const user = await requireStaff();

  if (isPublisherAdmin(user.role)) {
    return db.journal.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: { pages: true, submissions: true, issues: true, articles: true },
        },
      },
    });
  }

  return db.journal.findMany({
    where: {
      members: {
        some: {
          userId: user.id,
          isActive: true,
          role: { in: [...journalAdminRoles] },
        },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { pages: true, submissions: true, issues: true, articles: true },
      },
    },
  });
}

export async function canManageJournal(user: { id: string; role: string }, journalId: string) {
  if (isPublisherAdmin(user.role)) return true;

  const membership = await db.journalMember.findUnique({
    where: { journalId_userId: { journalId, userId: user.id } },
    select: { isActive: true, role: true },
  });

  return Boolean(
    membership?.isActive &&
      journalAdminRoles.includes(
        membership.role as (typeof journalAdminRoles)[number],
      ),
  );
}

export async function requireJournalAccess(slug: string) {
  const user = await requireStaff();
  const journal = await db.journal.findUnique({
    where: { slug },
    include: { publisher: true },
  });

  if (!journal) notFound();

  if (!(await canManageJournal(user, journal.id))) {
    redirect("/admin?error=You%20do%20not%20have%20access%20to%20that%20journal.");
  }

  return { user, journal };
}

export async function writeAudit(input: {
  journalId?: string | null;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}) {
  await db.cmsAuditLog.create({
    data: {
      journalId: input.journalId ?? null,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
    },
  });
}
