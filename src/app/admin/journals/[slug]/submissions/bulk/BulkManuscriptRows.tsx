"use client";

import { useMemo, useState } from "react";

type Props = {
  initialCount?: number;
};

export function BulkManuscriptRows({ initialCount = 5 }: Props) {
  const [count, setCount] = useState(initialCount);
  const rows = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);

  return (
    <>
      <div id="manuscript-rows">
        {rows.map((i) => (
          <div key={i} className="admin-card manuscript-row" style={{ marginTop: 12, padding: 16 }}>
            <h3 style={{ marginTop: 0 }}>
              Manuscript <span className="row-num">{i + 1}</span>
            </h3>
            <div className="admin-form-grid">
              <div className="admin-field full">
                <label>Title {i === 0 ? "(required for first row)" : ""}</label>
                <input name="title" {...(i === 0 ? { required: true, minLength: 5 } : {})} />
              </div>
              <div className="admin-field">
                <label>Corresponding author name</label>
                <input name="authorName" />
              </div>
              <div className="admin-field">
                <label>Corresponding author email</label>
                <input name="authorEmail" type="email" />
              </div>
              <div className="admin-field">
                <label>Affiliation</label>
                <input name="authorAffiliation" />
              </div>
              <div className="admin-field">
                <label>Manuscript file</label>
                <input name="manuscript" type="file" accept=".pdf,.doc,.docx,.rtf,.txt" />
              </div>
              <div className="admin-field full">
                <label>Abstract</label>
                <textarea name="abstract" rows={3} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="admin-form-actions" style={{ marginTop: 16, gap: 8, display: "flex" }}>
        <button
          className="admin-button secondary"
          type="button"
          id="add-manuscript-row"
          onClick={() => setCount((c) => c + 1)}
        >
          Add manuscript row
        </button>
        <button className="admin-button" type="submit">
          Create batch submissions
        </button>
      </div>
    </>
  );
}
