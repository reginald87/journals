"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { formatMoney } from "@/lib/money";
import { mediaHref } from "@/lib/image-url";
import { useDirectorySearch } from "./DirectorySearchContext";

export type DirectoryJournal = {
  id: string;
  name: string;
  shortName: string;
  coverTitle: string;
  discipline: string;
  description: string;
  tagline: string;
  keywords?: string;
  callForPapersTitle?: string;
  callForPapersSummary?: string;
  href: string;
  accentColor: string;
  coverUrl: string | null;
  articleCount: number;
  issueCount: number;
  apcAmount: number | null;
  apcCurrency: string;
  callForPapersActive: boolean;
};

export function JournalDirectory({
  journals,
  initialQuery = "",
}: {
  journals: DirectoryJournal[];
  initialQuery?: string;
}) {
  const context = useDirectorySearch();
  const [fallbackQuery, setFallbackQuery] = useState(initialQuery);
  const query = context ? context.query : fallbackQuery;
  const [discipline, setDiscipline] = useState("all");
  const [openCallsOnly, setOpenCallsOnly] = useState(false);

  function updateQuery(value: string) {
    if (context) context.setQuery(value);
    else setFallbackQuery(value);
  }

  const disciplines = useMemo(
    () => [...new Set(journals.map((journal) => journal.discipline))].sort(),
    [journals],
  );

  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return journals.filter((journal) => {
      if (discipline !== "all" && journal.discipline !== discipline) {
        return false;
      }
      if (openCallsOnly && !journal.callForPapersActive) return false;
      if (!terms.length) return true;

      const searchable = [
        journal.name,
        journal.shortName,
        journal.discipline,
        journal.tagline,
        journal.description,
        journal.coverTitle.replace(/<[^>]+>/g, " "),
        journal.callForPapersTitle,
        journal.callForPapersSummary,
        journal.keywords,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return terms.every((term) => searchable.includes(term));
    });
  }, [discipline, journals, openCallsOnly, query]);

  return (
    <div className="directory-browser">
      <div className="directory-tools">
        <label className="directory-search">
          <span className="sr-only">Search journals</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search journals, subjects or keywords"
            type="search"
          />
        </label>

        <label className="directory-select">
          <span>Subject</span>
          <select
            value={discipline}
            onChange={(event) => setDiscipline(event.target.value)}
          >
            <option value="all">All disciplines</option>
            {disciplines.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="directory-toggle">
          <input
            type="checkbox"
            checked={openCallsOnly}
            onChange={(event) => setOpenCallsOnly(event.target.checked)}
          />
          <span>Open calls only</span>
        </label>

        <span className="directory-result" aria-live="polite">
          {String(filtered.length).padStart(2, "0")} /{" "}
          {String(journals.length).padStart(2, "0")} titles
        </span>
      </div>

      {filtered.length ? (
        <div className="directory-list">
          {filtered.map((journal, index) => (
            <a
              className="directory-row"
              href={journal.href}
              key={journal.id}
              style={
                { "--journal-accent": journal.accentColor } as CSSProperties
              }
            >
              <span className="directory-cover" aria-hidden="true">
                <span
                  className={`directory-cover-book${journal.coverUrl ? " has-image" : ""}`}
                >
                  {journal.coverUrl ? (
                    <img
                      className="directory-cover-image"
                      src={mediaHref(journal.coverUrl) ?? ""}
                      alt=""
                    />
                  ) : (
                    <span className="directory-cover-fallback">
                      <span className="directory-cover-mark">ISP</span>
                      <span
                        className="directory-cover-title"
                        dangerouslySetInnerHTML={{
                          __html:
                            journal.coverTitle ||
                            journal.shortName ||
                            journal.name,
                        }}
                      />
                    </span>
                  )}
                </span>
              </span>
              <span className="directory-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="directory-copy">
                <span className="directory-subject">
                  {journal.discipline}
                </span>
                <span className="directory-name">{journal.name}</span>
                <span className="directory-description">
                  {journal.description || journal.tagline}
                </span>
                <span className="directory-badges">
                  <span className="directory-badge">
                    {journal.apcAmount != null
                      ? `APC ${formatMoney(journal.apcAmount, journal.apcCurrency)}`
                      : "No APC"}
                  </span>
                  {journal.callForPapersActive ? (
                    <span className="directory-badge call">Open call</span>
                  ) : null}
                </span>
              </span>
              <span className="directory-meta">
                <span>
                  <b>{journal.articleCount}</b> article
                  {journal.articleCount === 1 ? "" : "s"}
                </span>
                <span>
                  <b>{journal.issueCount}</b> issue
                  {journal.issueCount === 1 ? "" : "s"}
                </span>
              </span>
              <span className="directory-open">
                View journal
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M5 15 15 5M7 5h8v8" />
                </svg>
              </span>
            </a>
          ))}
        </div>
      ) : (
        <div className="directory-no-results">
          <p>No journals match “{query || discipline}”.</p>
          <button
            type="button"
            onClick={() => {
              updateQuery("");
              setDiscipline("all");
              setOpenCallsOnly(false);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
