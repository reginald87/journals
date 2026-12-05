import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/lib/auth-actions";
import { requireReviewer } from "@/lib/auth";
import "./reviewer.css";

export const metadata: Metadata = {
  title: { default: "Reviewer dashboard", template: "%s · Reviewer dashboard" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ReviewerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireReviewer();
  return (
    <div className="reviewer-shell">
      <aside className="reviewer-side">
        <Link href="/reviewer" className="reviewer-brand"><span>I</span><b>Reviewer workspace</b></Link>
        <p className="reviewer-muted">Integris Scholarly Publications</p>
        <nav className="reviewer-nav">
          <Link href="/reviewer">Assignments</Link>
          <Link href="/reviewer/profile">Profile</Link>
        </nav>
      </aside>
      <main className="reviewer-main">
        <header className="reviewer-top">
          <div>
            <p className="reviewer-kicker">Signed in</p>
            <b>{user.name}</b>
            <span>{user.email}</span>
          </div>
          <form action={logout}><button type="submit" className="reviewer-btn secondary">Sign out</button></form>
        </header>
        {children}
      </main>
    </div>
  );
}
