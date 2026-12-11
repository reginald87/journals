import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();
async function main() {
  const data = {
    publishers: await prisma.publisher.findMany(),
    users: await prisma.user.findMany(),
    journals: await prisma.journal.findMany(),
    journalPages: await prisma.journalPage.findMany(),
    pageBlocks: await prisma.pageBlock.findMany(),
    navigationItems: await prisma.navigationItem.findMany(),
    editorialMembers: await prisma.editorialMember.findMany(),
    sections: await prisma.section.findMany(),
    issues: await prisma.issue.findMany(),
    articles: await prisma.article.findMany(),
    articleAuthors: await prisma.articleAuthor.findMany(),
    articleFiles: await prisma.articleFile.findMany(),
    submissions: await prisma.submission.findMany(),
    submissionAuthors: await prisma.submissionAuthor.findMany(),
    suggestedReviewers: await prisma.suggestedReviewer.findMany(),
    reviewRounds: await prisma.reviewRound.findMany(),
    reviewerAssignments: await prisma.reviewerAssignment.findMany(),
    reviews: await prisma.review.findMany(),
    editorialDecisions: await prisma.editorialDecision.findMany(),
    submissionFiles: await prisma.submissionFile.findMany(),
    submissionComments: await prisma.submissionComment.findMany(),
    sessions: await prisma.session.findMany(),
    journalMembers: await prisma.journalMember.findMany(),
    payments: await prisma.payment.findMany(),
    notifications: await prisma.notification.findMany(),
    cmsAuditLogs: await prisma.cmsAuditLog.findMany(),
  };
  const out = path.join(process.cwd(), "prisma", "data-export.json");
  fs.writeFileSync(out, JSON.stringify(data, null, 2));
  console.log("exported", out);
}
main().catch((e)=>{console.error(e); process.exit(1);}).finally(async()=>{await prisma.$disconnect();});
