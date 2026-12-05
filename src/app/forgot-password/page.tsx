import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/admin/ForgotPasswordForm";
import "../login/login.css";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="login-shell">
      <section className="login-brand">
        <Link href="/" className="login-brandmark"><span className="login-seal">I</span><span><b>Integris Scholarly Publications</b><small>PUBLISHING PLATFORM</small></span></Link>
        <div className="login-brand-copy">
          <p className="login-overline">ACCOUNT ACCESS</p>
          <h1>Reset your<br /><em>password.</em></h1>
          <p>We’ll email a secure link so you can set a new password.</p>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <p className="login-overline">PASSWORD RESET</p>
          <h2>Forgot password</h2>
          <p className="login-lead">Enter your account email address.</p>
          <ForgotPasswordForm />
        </div>
      </section>
    </main>
  );
}
