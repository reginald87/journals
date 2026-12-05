import Link from "next/link";
import { db } from "@/lib/db";
import { requireReviewer } from "@/lib/auth";
import { formatSubmissionDate } from "@/lib/submission-status";

export default async function ReviewerPage() {
  const user = await requireReviewer();
  const assignments = await db.reviewerAssignment.findMany({
    where: { reviewerId: user.id },
    orderBy: { invitedAt: "desc" },
    include: { round: { include: { submission: { include: { journal: true } } } }, review: true },
  });

  return (
    <div>
      <section className="reviewer-card">
        <p className="reviewer-kicker">Peer review</p>
        <h1>Your assignments</h1>
        <p className="reviewer-note">Review manuscripts assigned to you and submit your recommendation to the editorial office.</p>
      </section>
      <div className="reviewer-list">
        {assignments.length ? assignments.map((assignment) => (
          <Link key={assignment.id} href={`/reviewer/assignments/${assignment.id}`} className="reviewer-item">
            <div>
              <div className="reviewer-meta">{assignment.round.submission.journal.name} · Round {assignment.round.round}</div>
              <h2 style={{ margin: "8px 0 0", font: "500 24px/1.15 var(--font-serif)" }}>{assignment.round.submission.title}</h2>
              <p>{assignment.round.submission.referenceCode} · {assignment.status.replaceAll("_", " ")}{assignment.review ? ` · ${assignment.review.recommendation}` : ""}</p>
            </div>
            <div className="reviewer-meta">Invited {formatSubmissionDate(assignment.invitedAt)}</div>
          </Link>
        )) : <div className="reviewer-card"><p className="reviewer-note">No review assignments yet.</p></div>}
      </div>
    </div>
  );
}
