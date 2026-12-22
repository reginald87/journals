"use client";
import { useActionState } from "react";
import { resendActivation } from "@/lib/activation-actions";

export function ResendActivationForm() {
  const [state, action, pending] = useActionState(resendActivation, {} as { error?: string; sent?: boolean });
  return (
    <form action={action} className="login-form" style={{ marginTop: 16 }}>
      <label>
        <span>Resend activation email</span>
        <input name="email" type="email" placeholder="you@example.com" required />
      </label>
      {state.error ? <p className="login-error">{state.error}</p> : null}
      {state.sent ? <p className="login-help">If an unactivated account exists for that email, a new activation link was sent.</p> : null}
      <button type="submit" className="login-submit" disabled={pending}>{pending ? "Sending..." : "Resend activation link"}</button>
    </form>
  );
}
