"use client";

import { useActionState, useRef, useState } from "react";
import { submitManuscript, type SubmissionFormState } from "@/lib/actions";

type Reviewer = { name: string; email: string; affiliation: string };

const emptyReviewer: Reviewer = { name: "", email: "", affiliation: "" };
const initialState: SubmissionFormState = { status: "idle" };

export function SubmissionForm({
  journalSlug,
  sections,
  isSignedIn,
  defaultAuthorName,
  defaultAuthorEmail,
  defaultAuthorAffiliation,
  defaultAuthorOrcid,
}: {
  journalSlug: string;
  sections: { id: string; name: string }[];
  isSignedIn: boolean;
  defaultAuthorName?: string;
  defaultAuthorEmail?: string;
  defaultAuthorAffiliation?: string;
  defaultAuthorOrcid?: string;
}) {
  const [state, formAction, pending] = useActionState(submitManuscript, initialState);
  const [reviewers, setReviewers] = useState<Reviewer[]>([{ ...emptyReviewer }]);
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const steps = [
    { title: "Manuscript" },
    { title: "Authors" },
    { title: "Review & declarations" },
  ];

  if (state.status === "success") {
    return (
      <div className="submission-success" role="status">
        <p className="eyebrow">Submission received</p>
        <h2>Thank you — your manuscript has been received.</h2>
        <p>{state.message}</p>
        {state.referenceCode ? (
          <p>
            Your reference is <strong>{state.referenceCode}</strong>. Keep this
            reference for correspondence with the editorial office.
          </p>
        ) : null}
        <div className="form-actions" style={{ border: 0, paddingTop: 0 }}>
          <a className="button-dark" href="/author">
            Open your author dashboard
          </a>
          {!isSignedIn ? (
            <a className="link-quiet" href="/login?next=/author">
              Sign in to dashboard
            </a>
          ) : null}
          <a className="link-quiet" href="submit">
            Start another submission
          </a>
        </div>
      </div>
    );
  }

  if (state.status === "activation_required") {
    return (
      <div className="submission-success" role="status">
        <p className="eyebrow">Activate your account</p>
        <h2>One more step before submission.</h2>
        <p>{state.message}</p>
        {state.email ? <p>Activation email: <strong>{state.email}</strong></p> : null}
        <p>Your manuscript was not submitted yet. After activation, sign in and submit it from this journal.</p>
        <div className="form-actions" style={{ border: 0, paddingTop: 0 }}>
          <a className="button-dark" href={`/login?next=${encodeURIComponent("/author")}`}>Sign in after activation</a>
          <a className="link-quiet" href="/login">Resend activation email</a>
          <a className="link-quiet" href="submit">Back to submission form</a>
        </div>
      </div>
    );
  }

  function updateReviewer(index: number, field: keyof Reviewer, value: string) {
    setReviewers((current) =>
      current.map((reviewer, reviewerIndex) =>
        reviewerIndex === index ? { ...reviewer, [field]: value } : reviewer,
      ),
    );
  }

  function addReviewer() {
    setReviewers((current) =>
      current.length >= 5 ? current : [...current, { ...emptyReviewer }],
    );
  }

  function removeReviewer(index: number) {
    setReviewers((current) =>
      current.length === 1
        ? [{ ...emptyReviewer }]
        : current.filter((_, reviewerIndex) => reviewerIndex !== index),
    );
  }

  function value(name: string) {
    const field = formRef.current?.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
      return field.value.trim();
    }
    return "";
  }

  function file(name: string) {
    const field = formRef.current?.elements.namedItem(name);
    return field instanceof HTMLInputElement ? field.files?.[0] ?? null : null;
  }

  function validateStep(currentStep: number) {
    if (currentStep === 0) {
      if (value("title").length < 5) return "Please enter a manuscript title (at least 5 characters).";
      const manuscript = file("manuscript");
      if (!manuscript || manuscript.size === 0) return "Please upload your manuscript file.";
      const name = manuscript.name.toLowerCase();
      const ok = [".pdf", ".doc", ".docx"].some((ext) => name.endsWith(ext));
      if (!ok) return "Please upload a PDF or Word manuscript file (.pdf, .doc, .docx).";
      if (manuscript.size > 20 * 1024 * 1024) return "The manuscript file must be 20 MB or smaller.";
      if (value("abstract").length < 50) return "Please enter an abstract of at least 50 characters.";
    }
    if (currentStep === 1) {
      if (!value("authorName")) return "Please enter the corresponding author's name.";
      const email = value("authorEmail");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Please enter a valid email address for the corresponding author.";
      if (!isSignedIn) {
        const password = value("password");
        const confirm = value("confirmPassword");
        if (password.length < 8) return "Choose a password of at least 8 characters so you can access your author dashboard.";
        if (password !== confirm) return "The passwords do not match.";
      }
      const coName = value("coAuthorName");
      const coEmail = value("coAuthorEmail");
      if ((coName || coEmail) && (!coName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(coEmail))) {
        return "Each co-author needs a name and a valid email address, or leave both fields blank.";
      }
    }
    if (currentStep === 2) {
      const hasIncompleteReviewer = reviewers.some((r) => (r.name.trim() || r.email.trim()) && (!r.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())));
      if (hasIncompleteReviewer) return "Each suggested reviewer needs a name and a valid email address, or remove the incomplete row.";
      const consent = formRef.current?.elements.namedItem("consent");
      if (consent instanceof HTMLInputElement && !consent.checked) return "Please confirm that the submission is authorised and accurate.";
    }
    return null;
  }

  function goNext() {
    const error = validateStep(step);
    if (error) {
      setStepError(error);
      return;
    }
    setStepError(null);
    setStep((current) => Math.min(steps.length - 1, current + 1));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    for (let i = 0; i < steps.length; i += 1) {
      const error = validateStep(i);
      if (error) {
        event.preventDefault();
        setStep(i);
        setStepError(error);
        return;
      }
    }
    setStepError(null);
  }

  return (
    <form ref={formRef} className="submission-form" action={formAction} noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="journalSlug" value={journalSlug} />

      {state.status === "error" ? (
        <div className="form-message error" role="alert">
          {state.message}
        </div>
      ) : null}
      {stepError ? (
        <div className="form-message error" role="alert">
          {stepError}
        </div>
      ) : null}

      <div className="submission-step-indicator">
        <span>
          Manuscript details - step {step + 1} of {steps.length}: {steps[step].title}
        </span>
      </div>

      <div hidden={step !== 0}>
        <div className="field">
          <label htmlFor="title">Manuscript title</label>
          <input id="title" name="title" required maxLength={300} />
        </div>
        <div className="field">
          <label htmlFor="manuscript">Manuscript file</label>
          <input
            id="manuscript"
            name="manuscript"
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            required
          />
          <span className="hint">
            Upload the manuscript file (PDF or Word, up to 20 MB).
          </span>
        </div>
        <div className="field">
          <label htmlFor="abstract">Abstract</label>
          <textarea
            id="abstract"
            name="abstract"
            required
            minLength={50}
            maxLength={4000}
            placeholder="Provide the abstract as it should be considered by the editor."
          />
          <span className="hint">
            At least 50 characters. The abstract can be refined during editorial
            handling.
          </span>
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="keywords">Keywords</label>
            <input
              id="keywords"
              name="keywords"
              placeholder="Comma-separated keywords"
            />
          </div>
          <div className="field">
            <label htmlFor="language">Language</label>
            <select id="language" name="language" defaultValue="en">
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="pt">Portuguese</option>
              <option value="es">Spanish</option>
              <option value="ar">Arabic</option>
              <option value="zh">Chinese</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="sectionId">Journal section</label>
          <select id="sectionId" name="sectionId" defaultValue="">
            <option value="">Editor to assign</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div hidden={step !== 1}>
        <div className="reviewer-block">
          <h2>Corresponding author</h2>
          <p>The author responsible for correspondence and the submission.</p>
          {isSignedIn ? (
            <div className="account-note">
              Signed in as <b>{defaultAuthorEmail}</b>. This submission will appear
              in your author dashboard.
            </div>
          ) : null}
          <div className="form-row">
            <div className="field">
              <label htmlFor="authorName">Full name</label>
              <input
                id="authorName"
                name="authorName"
                required
                autoComplete="name"
                defaultValue={defaultAuthorName}
              />
            </div>
            <div className="field">
              <label htmlFor="authorEmail">Email address</label>
              <input
                id="authorEmail"
                name="authorEmail"
                type="email"
                required
                autoComplete="email"
                defaultValue={defaultAuthorEmail}
                readOnly={isSignedIn}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="authorAffiliation">Affiliation</label>
              <input
                id="authorAffiliation"
                name="authorAffiliation"
                defaultValue={defaultAuthorAffiliation}
              />
            </div>
            <div className="field">
              <label htmlFor="authorOrcid">ORCID (optional)</label>
              <input
                id="authorOrcid"
                name="authorOrcid"
                placeholder="0000-0000-0000-0000"
                defaultValue={defaultAuthorOrcid}
              />
            </div>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="reviewer-block">
            <h2>Author account</h2>
            <p>
              To submit, use an activated author account. If you create a new account here, we will send an activation email and you will submit after activation (for account security and to prevent duplicate/spam submissions).
            </p>
            <div className="form-row">
              <div className="field">
                <label htmlFor="password">Create a password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <span className="hint">At least 8 characters.</span>
              </div>
              <div className="field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </div>
            <p className="hint">
              Already have an activated account? Use its password above, or <a href="/login">sign in first</a>.
              New account? Create one here or <a href="/register">register first</a>; you must activate by email before submission is accepted.
            </p>
          </div>
        ) : null}

        <div className="reviewer-block">
          <h2>Co-author (optional)</h2>
          <p>Add a co-author now or manage the full author list with the editor.</p>
          <div className="form-row">
            <div className="field">
              <label htmlFor="coAuthorName">Full name</label>
              <input id="coAuthorName" name="coAuthorName" />
            </div>
            <div className="field">
              <label htmlFor="coAuthorEmail">Email address</label>
              <input id="coAuthorEmail" name="coAuthorEmail" type="email" />
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="coAuthorAffiliation">Affiliation</label>
              <input id="coAuthorAffiliation" name="coAuthorAffiliation" />
            </div>
            <div className="field">
              <label htmlFor="coAuthorOrcid">ORCID (optional)</label>
              <input id="coAuthorOrcid" name="coAuthorOrcid" />
            </div>
          </div>
        </div>
      </div>

      <div hidden={step !== 2}>
        <div className="reviewer-block">
          <h2>Suggest reviewers</h2>
          <p>
            Suggestions are recommendations only. Editors choose reviewers and
            make all editorial decisions.
          </p>
          {reviewers.map((reviewer, index) => (
            <div className="reviewer-row" key={index}>
              {reviewers.length > 1 ? (
                <button
                  type="button"
                  className="remove-reviewer"
                  onClick={() => removeReviewer(index)}
                  aria-label="Remove suggested reviewer"
                >
                  ✕
                </button>
              ) : null}
              <div className="field">
                <label htmlFor={`reviewerName-${index}`}>Reviewer name</label>
                <input
                  id={`reviewerName-${index}`}
                  name="reviewerName"
                  value={reviewer.name}
                  onChange={(event) =>
                    updateReviewer(index, "name", event.target.value)
                  }
                />
              </div>
              <div className="field">
                <label htmlFor={`reviewerEmail-${index}`}>Reviewer email</label>
                <input
                  id={`reviewerEmail-${index}`}
                  name="reviewerEmail"
                  type="email"
                  value={reviewer.email}
                  onChange={(event) =>
                    updateReviewer(index, "email", event.target.value)
                  }
                />
              </div>
              <div className="field full">
                <label htmlFor={`reviewerAffiliation-${index}`}>
                  Reviewer affiliation (optional)
                </label>
                <input
                  id={`reviewerAffiliation-${index}`}
                  name="reviewerAffiliation"
                  value={reviewer.affiliation}
                  onChange={(event) =>
                    updateReviewer(index, "affiliation", event.target.value)
                  }
                />
              </div>
            </div>
          ))}
          {reviewers.length < 5 ? (
            <button type="button" className="add-reviewer" onClick={addReviewer}>
              + Add another suggested reviewer
            </button>
          ) : null}
        </div>

        <div className="reviewer-block">
          <h2>Declarations</h2>
          <div className="field">
            <label htmlFor="coverLetter">Cover letter (optional)</label>
            <textarea id="coverLetter" name="coverLetter" />
          </div>
          <div className="field">
            <label htmlFor="competingInterests">Competing interests</label>
            <textarea id="competingInterests" name="competingInterests" />
          </div>
          <div className="field">
            <label htmlFor="funding">Funding</label>
            <textarea id="funding" name="funding" />
          </div>
          <div className="field">
            <label htmlFor="dataAvailability">Data availability</label>
            <textarea id="dataAvailability" name="dataAvailability" />
          </div>
        </div>

        <div className="field">
          <label style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
            <input type="checkbox" name="consent" required style={{ width: "auto", marginTop: 2 }} />
            <span style={{ letterSpacing: 0, textTransform: "none" }}>
              I confirm that this submission is authorised by all authors and that
              the information provided is accurate.
            </span>
          </label>
        </div>
      </div>

      <div className="form-actions">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
          >
            Back
          </button>
        ) : null}
        {step < steps.length - 1 ? (
          <button
            type="button"
            onClick={goNext}
          >
            Next
          </button>
        ) : (
          <button type="submit" disabled={pending}>
            {pending ? "Submitting…" : "Submit manuscript"}
          </button>
        )}
      </div>
    </form>
  );
}
