import type { Metadata } from "next";
import Link from "next/link";
import { requireReviewer } from "@/lib/auth";
import { changeReviewerPassword, updateReviewerProfile } from "@/lib/reviewer-actions";

export const metadata: Metadata = { title: "Profile" };

export default async function ReviewerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const query = await searchParams;
  const user = await requireReviewer();

  return (
    <div>
      <Link className="reviewer-muted" href="/reviewer">← Back to assignments</Link>
      {query.saved ? <div className="reviewer-card" style={{ marginTop: 16 }}><p className="reviewer-note">{query.saved}</p></div> : null}
      {query.error ? <div className="reviewer-card" style={{ marginTop: 16 }}><p className="reviewer-note">{query.error}</p></div> : null}

      <section className="reviewer-card" style={{ marginTop: 16 }}>
        <p className="reviewer-kicker">Account</p>
        <h1>Reviewer profile</h1>
        <p className="reviewer-note">Keep your contact details current so editors can reach you about assignments.</p>
      </section>

      <section className="reviewer-card">
        <h2>Contact details</h2>
        <form action={updateReviewerProfile}>
          <div className="reviewer-field">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" defaultValue={user.name} required minLength={2} />
          </div>
          <div className="reviewer-field">
            <label htmlFor="affiliation">Affiliation</label>
            <input id="affiliation" name="affiliation" defaultValue={user.affiliation} />
          </div>
          <div className="reviewer-field">
            <label htmlFor="orcid">ORCID</label>
            <input id="orcid" name="orcid" defaultValue={user.orcid ?? ""} placeholder="0000-0000-0000-0000" />
          </div>
          <button className="reviewer-btn" type="submit">Save profile</button>
        </form>
      </section>

      <section className="reviewer-card">
        <h2>Password</h2>
        <p className="reviewer-note">Use a unique password of at least 8 characters.</p>
        <form action={changeReviewerPassword}>
          <div className="reviewer-field">
            <label htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
          </div>
          <div className="reviewer-field">
            <label htmlFor="password">New password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
          </div>
          <div className="reviewer-field">
            <label htmlFor="confirmPassword">Confirm new password</label>
            <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} />
          </div>
          <button className="reviewer-btn" type="submit">Update password</button>
        </form>
      </section>
    </div>
  );
}
