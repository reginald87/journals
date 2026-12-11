import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

type Row = Record<string, unknown> & { id: string };
type ModelDelegate = {
  upsert: (args: { where: { id: string }; create: Row; update: Row }) => Promise<unknown>;
};

async function main() {
  const file = process.argv[2] || path.join(process.cwd(), "prisma", "data-export.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Row[]>;

  // order matters due to FKs
  const order = [
    "publishers",
    "users",
    "journals",
    "journalPages",
    "pageBlocks",
    "navigationItems",
    "editorialMembers",
    "sections",
    "issues",
    "submissions",
    "submissionAuthors",
    "suggestedReviewers",
    "reviewRounds",
    "reviewerAssignments",
    "reviews",
    "editorialDecisions",
    "submissionFiles",
    "submissionComments",
    "articles",
    "articleAuthors",
    "articleFiles",
    "sessions",
    "journalMembers",
    "payments",
    "notifications",
    "cmsAuditLogs",
  ] as const;

  const modelMap: Record<(typeof order)[number], ModelDelegate> = {
    publishers: prisma.publisher as unknown as ModelDelegate,
    users: prisma.user as unknown as ModelDelegate,
    journals: prisma.journal as unknown as ModelDelegate,
    journalPages: prisma.journalPage as unknown as ModelDelegate,
    pageBlocks: prisma.pageBlock as unknown as ModelDelegate,
    navigationItems: prisma.navigationItem as unknown as ModelDelegate,
    editorialMembers: prisma.editorialMember as unknown as ModelDelegate,
    sections: prisma.section as unknown as ModelDelegate,
    issues: prisma.issue as unknown as ModelDelegate,
    articles: prisma.article as unknown as ModelDelegate,
    articleAuthors: prisma.articleAuthor as unknown as ModelDelegate,
    articleFiles: prisma.articleFile as unknown as ModelDelegate,
    submissions: prisma.submission as unknown as ModelDelegate,
    submissionAuthors: prisma.submissionAuthor as unknown as ModelDelegate,
    suggestedReviewers: prisma.suggestedReviewer as unknown as ModelDelegate,
    reviewRounds: prisma.reviewRound as unknown as ModelDelegate,
    reviewerAssignments: prisma.reviewerAssignment as unknown as ModelDelegate,
    reviews: prisma.review as unknown as ModelDelegate,
    editorialDecisions: prisma.editorialDecision as unknown as ModelDelegate,
    submissionFiles: prisma.submissionFile as unknown as ModelDelegate,
    submissionComments: prisma.submissionComment as unknown as ModelDelegate,
    sessions: prisma.session as unknown as ModelDelegate,
    journalMembers: prisma.journalMember as unknown as ModelDelegate,
    payments: prisma.payment as unknown as ModelDelegate,
    notifications: prisma.notification as unknown as ModelDelegate,
    cmsAuditLogs: prisma.cmsAuditLog as unknown as ModelDelegate,
  };

  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=0");

  for (const key of order) {
    const rows = data[key] || [];
    if (!rows.length) {
      console.log(`skip ${key} (0)`);
      continue;
    }
    const model = modelMap[key];
    let count = 0;
    for (const row of rows) {
      const fixed: Row = { id: row.id };
      for (const [k, v] of Object.entries(row)) {
        if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
          fixed[k] = new Date(v);
        } else {
          fixed[k] = v;
        }
      }
      await model.upsert({ where: { id: fixed.id }, create: fixed, update: fixed });
      count++;
    }
    console.log(`imported ${key}: ${count}`);
  }

  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
  console.log("Import complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
