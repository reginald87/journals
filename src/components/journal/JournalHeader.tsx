import type { JournalDetail } from "@/lib/queries";
import { withBase } from "@/lib/site";
import { JournalNav } from "./JournalNav";

function splitJournalName(name: string) {
  const marker = " of ";
  const index = name.indexOf(marker);
  if (index === -1) return [name, ""] as const;
  return [name.slice(0, index + marker.length - 1), name.slice(index + marker.length)] as const;
}

export function JournalHeader({
  journal,
  basePath,
  issueLabel,
}: {
  journal: JournalDetail;
  basePath: string;
  issueLabel?: string | null;
}) {
  const [prefix, rest] = splitJournalName(journal.name);
  const homeHref = basePath || "/";
  const submitHref = withBase(basePath, "submit");

  return (
    <>
      <div className="topline">
        <div className="container top-inner">
          <span>{journal.publisher.name.toUpperCase()}</span>
          <span>PEER REVIEWED · {journal.discipline.toUpperCase() || "OPEN ACCESS JOURNAL NETWORK"}</span>
        </div>
      </div>
      <header className="masthead container">
        <a className="wordmark" href={homeHref}>
          <span className="seal">{journal.name.charAt(0)}</span>
          <span className="brandtext">
            <b>
              {prefix}
              {rest ? (
                <>
                  <br />
                  {rest}
                </>
              ) : null}
            </b>
            <small>{journal.publisher.name.toUpperCase()}</small>
          </span>
        </a>
        <div className="mast-meta">
          <span>{issueLabel || "VOLUME / ISSUE"}</span>
          <b>
            {journal.issn
              ? `ISSN ${journal.issn}`
              : "ISSN — EDITOR SETUP REQUIRED"}
          </b>
        </div>
        <a className="submit-small" href={submitHref}>
          Submit manuscript <span>↗</span>
        </a>
      </header>
      <JournalNav items={journal.navigationItems} basePath={basePath} />
    </>
  );
}
