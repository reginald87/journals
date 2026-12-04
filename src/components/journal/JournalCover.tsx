import type { CSSProperties } from "react";
import type { JournalDetail } from "@/lib/queries";

function abbreviation(name: string) {
  return name
    .replace(/[^a-zA-Z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 8)
    .toUpperCase();
}

export function JournalCover({
  journal,
  index,
}: {
  journal: JournalDetail;
  index?: number;
}) {
  const style = {
    "--journal-accent": journal.accentColor,
  } as CSSProperties;

  return (
    <div className="cover-stage" style={style}>
      <span className="stage-index">
        {abbreviation(journal.name)}&nbsp; / &nbsp;{String(index ?? 1).padStart(2, "0")}
      </span>
      <div className="cover-shadow" />
      <div className="journal-cover">
        <div className="cover-top">
          <span>
            RESEARCH JOURNAL
            <br />
            PUBLICATIONS LIMITED
          </span>
          <span>{String(index ?? 1).padStart(2, "0")}</span>
        </div>
        <div className="cover-art">
          <div className="art-disc" />
          <div className="art-orbit" />
          <div className="art-orbit orbit-two" />
          <div className="art-stem" />
        </div>
        <div
          className="cover-title"
          dangerouslySetInnerHTML={{
            __html: journal.coverTitle || journal.shortName || journal.name,
          }}
        />
        <div className="cover-bottom">
          <span>
            {journal.frequency
              ? journal.frequency.toUpperCase()
              : "PUBLICATION FREQUENCY TO BE CONFIRMED"}
          </span>
          <span>{abbreviation(journal.name)}</span>
        </div>
      </div>
      <div className="cover-caption">
        JOURNAL IDENTITY
        <br />
        {journal.coverUrl ? "PUBLISHED COVER" : "ARTWORK TO BE ADDED"}
      </div>
    </div>
  );
}
