import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import "./login.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect("/admin");

  const { next } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") ? next : "/admin";

  return (
    <main className="login-shell">
      <section className="login-brand">
        <Link href="/" className="login-brandmark">
          <span className="login-seal">R</span>
          <span>
            <b>Research Journal Publications</b>
            <small>PUBLISHING PLATFORM</small>
          </span>
        </Link>
        <div className="login-brand-copy">
          <p className="login-overline">PUBLISHER CMS</p>
          <h1>
            Manage the network,
            <br />
            <em>one journal at a time.</em>
          </h1>
          <p>
            Sign in to edit journal identities, public pages, navigation, and
            editorial information. Editorial workflow tools are being added in
            the next phase.
          </p>
        </div>
        <p className="login-footnote">
          Authorised staff only. Access is recorded in the CMS audit log.
        </p>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <p className="login-overline">SECURE SIGN IN</p>
          <h2>Welcome back.</h2>
          <p className="login-lead">
            Enter your publisher or journal staff credentials.
          </p>
          <LoginForm next={target} />
          <Link className="login-back" href="/">
            ← Return to the journal directory
          </Link>
        </div>
      </section>
    </main>
  );
}
