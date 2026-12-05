"use client";

import { useState } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { RegisterForm } from "@/components/admin/RegisterForm";
import { SubmissionForm } from "./SubmissionForm";

export function SubmitPanel({
  journalSlug,
  sections,
  isSignedIn,
  defaultAuthorName,
  defaultAuthorEmail,
  defaultAuthorAffiliation,
  defaultAuthorOrcid,
  nextHref,
}: {
  journalSlug: string;
  sections: { id: string; name: string }[];
  isSignedIn: boolean;
  defaultAuthorName?: string;
  defaultAuthorEmail?: string;
  defaultAuthorAffiliation?: string;
  defaultAuthorOrcid?: string;
  nextHref: string;
}) {
  const [bypassed, setBypassed] = useState(false);
  const [tab, setTab] = useState<"register" | "login">("register");

  if (isSignedIn || bypassed) {
    return (
      <SubmissionForm
        journalSlug={journalSlug}
        sections={sections}
        isSignedIn={isSignedIn}
        defaultAuthorName={defaultAuthorName}
        defaultAuthorEmail={defaultAuthorEmail}
        defaultAuthorAffiliation={defaultAuthorAffiliation}
        defaultAuthorOrcid={defaultAuthorOrcid}
      />
    );
  }

  return (
    <div className="account-gate">
      <div className="submission-step-indicator">
        <span>Before step 1 — your author account</span>
      </div>
      <div className="account-gate-head">
        <h2>
          {tab === "register"
            ? "Create your author account."
            : "Sign in to continue."}
        </h2>
        <p>
          Set up your account before you begin so you can track this
          submission from editorial assessment through peer review to
          publication. Register once and use the same account for every
          journal in the network.
        </p>
      </div>
      <div className="account-gate-tabs" role="tablist" aria-label="Author account">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          className={tab === "register" ? "active" : undefined}
          onClick={() => setTab("register")}
        >
          New author — create an account
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          className={tab === "login" ? "active" : undefined}
          onClick={() => setTab("login")}
        >
          Already registered — sign in
        </button>
      </div>
      {tab === "register" ? (
        <RegisterForm next={nextHref} />
      ) : (
        <LoginForm next={nextHref} />
      )}
      <p className="account-gate-skip">
        Not ready to decide?{" "}
        <button type="button" onClick={() => setBypassed(true)}>
          Continue without an account
        </button>{" "}
        — you will create your password as part of the submission.
      </p>
    </div>
  );
}
