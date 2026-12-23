import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { ResendActivationForm } from "@/components/admin/ResendActivationForm";
import { getCurrentUser, homePathForRole } from "@/lib/auth";
import "./login.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homePathForRole(user.role));

  const { next, reset, activate, activated } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") ? next : "";

  return (
    <main className="login-shell">
      <section className="login-brand">
        <Link href="/" className="login-brandmark">
          <span className="login-seal">I</span>
          <span>
            <b>Integris Scholarly Publications</b>
            <small>PUBLISHING PLATFORM</small>
          </span>
        </Link>
        <div className="login-brand-copy">
          <p className="login-overline">AUTHOR &amp; PUBLISHER SIGN IN</p>
          <h1>
            Follow your research,
            <br />
            <em>from submission to publication.</em>
          </h1>
          <p>
            Authors can track manuscripts, read editorial updates, and find
            published articles. Publisher and journal staff can sign in to
            manage the network and its journals.
          </p>
        </div>
        <p className="login-footnote">
          Author and staff access. CMS activity is recorded in the audit log.
        </p>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <p className="login-overline">SECURE SIGN IN</p>
          <h2>Welcome back.</h2>
          <p className="login-lead">
            Enter your author, reviewer, or publisher staff credentials.
          </p>
          {reset ? <p className="login-help" style={{ marginBottom: 16 }}>Password updated. Sign in with your new password.</p> : null}
          {activate ? <p className="login-help" style={{ marginBottom: 16 }}>Account created. Check your email and activate your account before signing in or submitting a manuscript.</p> : null}
          {activated ? <p className="login-help" style={{ marginBottom: 16 }}>Your account is activated. You can sign in now.</p> : null}
          <LoginForm next={target} />
          <ResendActivationForm />
          <Link className="login-back" href={target ? `/register?next=${encodeURIComponent(target)}` : "/register"}>
            New author? Create an account
          </Link>
          <Link className="login-back login-alt" href="/">
            ← Return to the journal directory
          </Link>
        </div>
      </section>
    </main>
  );
}
