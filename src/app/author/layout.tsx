import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import "./author.css";

export const metadata: Metadata = {
  title: {
    default: "Author dashboard",
    template: "%s · Author dashboard",
  },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AuthorLayout({ children }: LayoutProps<"/author">) {
  const user = await requireAccount();

  return (
    <div className="author-page">
      <header className="author-topbar">
        <div className="author-container author-topbar-inner">
          <Link className="author-brand" href="/author">
            <span className="author-seal">I</span>
            <span>
              <b>Author dashboard</b>
              <small>INTEGRIS SCHOLARLY PUBLICATIONS</small>
            </span>
          </Link>
          <div className="author-account">
            <span>
              <b>{user.name}</b>
              <small>{user.email}</small>
            </span>
            <Link className="author-toplink" href="/">
              Journal directory
            </Link>
            <form action={logout}>
              <button type="submit">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="author-main">{children}</main>
      <footer className="author-footer">
        <div className="author-container">
          <span>© {new Date().getFullYear()} Integris Scholarly Publications</span>
          <span>Author correspondence is managed by each journal.</span>
        </div>
      </footer>
    </div>
  );
}
