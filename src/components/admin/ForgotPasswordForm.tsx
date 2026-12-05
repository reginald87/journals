"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset, type PasswordResetState } from "@/lib/auth-actions";

const initial: PasswordResetState = {};

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  return (
    <form action={action} className="login-form">
      {state.error ? <p className="login-error">{state.error}</p> : null}
      {state.success ? <p className="login-help">If an account exists for that email, a reset link has been sent.</p> : null}
      <label><span>Email address</span><input name="email" type="email" required autoComplete="email" /></label>
      <button type="submit" disabled={pending}>{pending ? "Sending..." : "Send reset link"}</button>
      <p className="login-help"><Link href="/login">Back to sign in</Link></p>
    </form>
  );
}
