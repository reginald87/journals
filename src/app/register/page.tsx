import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/admin/RegisterForm";
import { getCurrentUser, homePathForRole } from "@/lib/auth";
import "../login/login.css";

export const metadata: Metadata = {
  title: "Create an author account",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  const { next } = await searchParams;
  const safeNext = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "";
  if (user) redirect(safeNext || homePathForRole(user.role));

  return (
    <main className="login-shell">
      <section className="login-brand">
        <Link href="/" className="login-brandmark">
          <span className="login-seal">I</span>
          <span>
            <b>Integris Scholarly Publications</b>
            <small>AUTHOR ACCOUNT</small>
          </span>
        </Link>
        <div className="login-brand-copy">
          <p className="login-overline">SUBMISSION TRACKING</p>
          <h1>
            One account for every
            <br />
            <em>manuscript you submit.</em>
          </h1>
          <p>
            Follow each submission from editorial assessment and peer review to
            acceptance and publication. The editorial office will email you at
            every stage, and your dashboard keeps the whole record in one place.
          </p>
        </div>
        <p className="login-footnote">
          Your account details are used only for editorial correspondence.
        </p>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <p className="login-overline">NEW AUTHOR</p>
          <h2>Create an account.</h2>
          <p className="login-lead">
            Register once, then use the same account for every journal in the
            network.
          </p>
          <RegisterForm next={safeNext} />
          <Link className="login-back" href={safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : "/login"}>
            ← Already registered? Sign in
          </Link>
          <Link className="login-back login-alt" href="/">
            Return to the journal directory
          </Link>
        </div>
      </section>
    </main>
  );
}
