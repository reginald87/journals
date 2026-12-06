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
  const [tab, setTab] = useState<"register" | "login">("register");

  if (isSignedIn) {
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
        <span>Step 1 of 2 - Author account</span>
      </div>
      <div className="account-gate-head">
        <h2>
          {tab === "register"
            ? "Create your author account."
            : "Sign in to continue."}
        </h2>
        <p>
          Create an account or sign in before submitting your manuscript. This
          lets you track the submission from editorial assessment through peer
          review to publication. The same account works across every journal in
          the network.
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
          Create account
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          className={tab === "login" ? "active" : undefined}
          onClick={() => setTab("login")}
        >
          Sign in
        </button>
      </div>
      {tab === "register" ? <RegisterForm next={nextHref} /> : <LoginForm next={nextHref} />}
    </div>
  );
}
