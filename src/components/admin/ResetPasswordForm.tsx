"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPassword, type PasswordResetState } from "@/lib/auth-actions";

const initial: PasswordResetState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, initial);
  return (
    <form action={action} className="login-form">
      <input type="hidden" name="token" value={token} />
      {state.error ? <p className="login-error">{state.error}</p> : null}
      <label><span>New password</span><input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
      <label><span>Confirm password</span><input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" /></label>
      <button type="submit" disabled={pending}>{pending ? "Saving..." : "Reset password"}</button>
      <p className="login-help"><Link href="/login">Back to sign in</Link></p>
    </form>
  );
}
