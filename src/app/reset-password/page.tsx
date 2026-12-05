import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/admin/ResetPasswordForm";
import "../login/login.css";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="login-shell">
      <section className="login-brand">
        <Link href="/" className="login-brandmark"><span className="login-seal">I</span><span><b>Integris Scholarly Publications</b><small>PUBLISHING PLATFORM</small></span></Link>
        <div className="login-brand-copy">
          <p className="login-overline">ACCOUNT ACCESS</p>
          <h1>Choose a new<br /><em>password.</em></h1>
          <p>Set a new password to access your author, reviewer, or editor account.</p>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <p className="login-overline">SECURE RESET</p>
          <h2>Set new password</h2>
          <p className="login-lead">Your reset link expires in 1 hour.</p>
          {token ? <ResetPasswordForm token={token} /> : <p className="login-error">Reset link is missing or invalid.</p>}
          <Link className="login-back" href="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
