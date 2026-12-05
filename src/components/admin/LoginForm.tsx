"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/lib/auth-actions";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form className="login-form" action={formAction}>
      <input type="hidden" name="next" value={next} />
      {state.error ? (
        <div className="login-error" role="alert">
          {state.error}
        </div>
      ) : null}
      <label>
        <span>Email address</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus
        />
      </label>
      <label>
        <span>Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <p className="login-help" style={{ margin: 0, fontSize: 12 }}>
        <a href="/forgot-password">Forgot password?</a>
        <span style={{ color: "#5f706e" }}> Invited reviewer? Use this link to activate your account.</span>
      </p>
      <button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
