import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireReviewer } from "@/lib/auth";
import { formatSubmissionDate } from "@/lib/submission-status";
import { respondToReviewInvitation, submitAssignedReview } from "@/lib/submission-actions";

function parseKeywords(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

export default async function ReviewerAssignmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireReviewer();
  const assignment = await db.reviewerAssignment.findFirst({
    where: { id, reviewerId: user.id },
    include: { review: true, round: { include: { submission: { include: { journal: { select: { name: true } }, section: { select: { name: true } }, files: { orderBy: { createdAt: "desc" } } } } } } },
  });
  if (!assignment) notFound();
  const submission = assignment.round.submission;
  const keywords = parseKeywords(submission.keywords);

  return (
    <div>
      <Link className="reviewer-muted" href="/reviewer">← Back to assignments</Link>
      {query.saved ? <div className="reviewer-card" style={{ marginTop: 16 }}><p className="reviewer-note">{query.saved}</p></div> : null}
      {query.error ? <div className="reviewer-card" style={{ marginTop: 16 }}><p className="reviewer-note">{query.error}</p></div> : null}
      <section className="reviewer-card" style={{ marginTop: 16 }}>
        <p className="reviewer-kicker">{submission.journal.name} · Round {assignment.round.round}</p>
        <h1>{submission.title}</h1>
        <p className="reviewer-note">{submission.referenceCode}{submission.section ? ` · ${submission.section.name}` : ""} · Invited {formatSubmissionDate(assignment.invitedAt)}</p>
        <p className="reviewer-note"><b>Status:</b> {assignment.status.replaceAll("_", " ")}{assignment.review ? ` · Recommendation: ${assignment.review.recommendation}` : ""}</p>
      </section>
      <section className="reviewer-card">
        <h2>Abstract</h2>
        <p className="reviewer-note" style={{ whiteSpace: "pre-wrap" }}>{submission.abstract || "No abstract supplied."}</p>
        {keywords.length ? <p className="reviewer-note"><b>Keywords:</b> {keywords.join(", ")}</p> : null}
      </section>
      <section className="reviewer-card">
        <h2>Files</h2>
        {submission.files.length ? <ul className="reviewer-note">{submission.files.map((file) => <li key={file.id}><a className="reviewer-muted" href={`/api/files/${file.id}`} target="_blank" rel="noreferrer">{file.fileName}</a> <span className="reviewer-meta">({file.kind})</span></li>)}</ul> : <p className="reviewer-note">No files available.</p>}
      </section>
      <section className="reviewer-card">
        <h2>Invitation</h2>
        <p className="reviewer-note">Accept the invitation before submitting a review. If you decline, the editor will be notified.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
          <form action={respondToReviewInvitation}><input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="response" value="ACCEPT" /><button className="reviewer-btn" type="submit">Accept invitation</button></form>
          <form action={respondToReviewInvitation}><input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="response" value="DECLINE" /><button className="reviewer-btn secondary" type="submit">Decline</button></form>
        </div>
      </section>

      <section className="reviewer-card">
        <h2>Submit review</h2>
        <p className="reviewer-note">Your recommendation and comments will be visible to the editorial team. Comments to author may be shared with authors by the editor.</p>
        {assignment.status === "DECLINED" ? <p className="reviewer-note">You declined this invitation.</p> : assignment.status === "INVITED" ? <p className="reviewer-note">Accept the invitation to submit your review.</p> : (
        <form action={submitAssignedReview}>
          <input type="hidden" name="assignmentId" value={assignment.id} />
          <div className="reviewer-field">
            <label htmlFor="recommendation">Recommendation</label>
            <select id="recommendation" name="recommendation" defaultValue={assignment.review?.recommendation ?? "REVISE"}>
              <option value="ACCEPT">Accept</option>
              <option value="REVISE">Revise</option>
              <option value="DECLINE">Decline</option>
            </select>
          </div>
          <div className="reviewer-field">
            <label htmlFor="commentsToAuthor">Comments to author</label>
            <textarea id="commentsToAuthor" name="commentsToAuthor" defaultValue={assignment.review?.commentsToAuthor ?? ""} />
          </div>
          <div className="reviewer-field">
            <label htmlFor="commentsToEditor">Confidential comments to editor</label>
            <textarea id="commentsToEditor" name="commentsToEditor" defaultValue={assignment.review?.commentsToEditor ?? ""} />
          </div>
          <button className="reviewer-btn" type="submit">{assignment.review ? "Update review" : "Submit review"}</button>
        </form>
        )}
      </section>
    </div>
  );
}
