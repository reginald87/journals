"use client";

import { useActionState, useState } from "react";
import {
  submitManuscript,
  type SubmissionFormState,
} from "@/lib/actions";

type Reviewer = { name: string; email: string; affiliation: string };

const emptyReviewer: Reviewer = { name: "", email: "", affiliation: "" };

const initialState: SubmissionFormState = { status: "idle" };

export function SubmissionForm({
  journalSlug,
  sections,
}: {
  journalSlug: string;
  sections: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    submitManuscript,
    initialState,
  );
  const [reviewers, setReviewers] = useState<Reviewer[]>([{ ...emptyReviewer }]);

  if (state.status === "success") {
    return (
      <div className="submission-success" role="status">
        <p className="eyebrow">SUBMISSION RECEIVED</p>
        <h2>Thank you — your manuscript has been recorded.</h2>
        <p>{state.message}</p>
        {state.referenceCode ? (
          <p>
            Your reference is <strong>{state.referenceCode}</strong>. Keep this
            reference for correspondence with the editorial office.
          </p>
        ) : null}
        <a className="button-dark" href="submit">
          Start another submission&nbsp; ↗
        </a>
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

  return (
    <form className="submission-form" action={formAction}>
      <input type="hidden" name="journalSlug" value={journalSlug} />

      {state.status === "error" ? (
        <div className="form-message error" role="alert">
          {state.message}
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="title">Manuscript title</label>
        <input id="title" name="title" required maxLength={300} />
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

      <div className="reviewer-block">
        <h2>Corresponding author</h2>
        <p>The author responsible for correspondence and the submission.</p>
        <div className="form-row">
          <div className="field">
            <label htmlFor="authorName">Full name</label>
            <input id="authorName" name="authorName" required autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="authorEmail">Email address</label>
            <input
              id="authorEmail"
              name="authorEmail"
              type="email"
              required
              autoComplete="email"
            />
          </div>
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="authorAffiliation">Affiliation</label>
            <input id="authorAffiliation" name="authorAffiliation" />
          </div>
          <div className="field">
            <label htmlFor="authorOrcid">ORCID (optional)</label>
            <input id="authorOrcid" name="authorOrcid" placeholder="0000-0000-0000-0000" />
          </div>
        </div>
      </div>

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

      <div className="form-actions">
        <button type="submit" disabled={pending}>
          {pending ? "Submitting…" : "Submit manuscript ↗"}
        </button>
        <span className="hint">
          Manuscript files will be requested by the editorial office after
          initial assessment.
        </span>
      </div>
    </form>
  );
}
