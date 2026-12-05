"use client";

import { useActionState } from "react";
import { register, type RegisterState } from "@/lib/auth-actions";

export function RegisterForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(
    register,
    {},
  );

  return (
    <form className="login-form" action={formAction}>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state.error ? (
        <div className="login-error" role="alert">
          {state.error}
        </div>
      ) : null}
      <label>
        <span>Full name</span>
        <input name="name" autoComplete="name" required autoFocus />
      </label>
      <label>
        <span>Email address</span>
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        <span>Affiliation (optional)</span>
        <input name="affiliation" autoComplete="organization" />
      </label>
      <label>
        <span>ORCID (optional)</span>
        <input name="orcid" placeholder="0000-0000-0000-0000" />
      </label>
      <label>
        <span>Password</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <label>
        <span>Confirm password</span>
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create author account ↗"}
      </button>
    </form>
  );
}
