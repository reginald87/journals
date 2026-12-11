import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin";
import { changeAccountPassword, updateAccountProfile } from "@/lib/account-actions";

export const metadata: Metadata = {
  title: "My account",
};

export default async function AdminAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const query = await searchParams;
  const user = await requireStaff();

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">ACCOUNT</p>
          <h1 className="admin-title">
            My <em>account.</em>
          </h1>
          <p className="admin-lead">
            Update the email address and password you use to sign in.
          </p>
        </div>
      </header>

      {query.saved ? (
        <div className="admin-flash success" role="status">
          {query.saved}
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {query.error}
        </div>
      ) : null}

      <form className="admin-card" action={updateAccountProfile}>
        <h2>Profile</h2>
        <p>These details identify your CMS account.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" defaultValue={user.name} required minLength={2} />
          </div>
          <div className="admin-field">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" defaultValue={user.email} required />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">Save profile</button>
        </div>
      </form>

      <form className="admin-card" action={changeAccountPassword}>
        <h2>Password</h2>
        <p>Use a strong password of at least 8 characters.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
          </div>
          <div className="admin-field">
            <label htmlFor="password">New password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div className="admin-field">
            <label htmlFor="confirmPassword">Confirm new password</label>
            <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">Update password</button>
        </div>
      </form>
    </>
  );
}
