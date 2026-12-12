import type { CSSProperties } from "react";
import type { JournalDetail } from "@/lib/queries";
import { mediaHref } from "@/lib/media";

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

function seedFrom(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function CoverMotif({ seed }: { seed: number }) {
  const variant = seed % 3;
  const cx = 92 + (seed % 56);
  const cy = 70 + ((seed >> 3) % 40);

  if (variant === 1) {
    const lines = Array.from({ length: 13 }, (_, index) => {
      const y = 14 + index * 13;
      const amplitude = 5 + ((seed >> (index % 12)) % 14);
      return {
        d: `M -20 ${y} C 40 ${y - amplitude}, 82 ${y + amplitude}, 124 ${y - amplitude * 0.4} S 206 ${y + amplitude}, 260 ${y}`,
        opacity: 0.6 - (index % 5) * 0.08,
      };
    });

    return (
      <svg
        className="cover-svg"
        viewBox="0 0 240 180"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {lines.map((line, index) => (
          <path key={index} d={line.d} opacity={line.opacity} />
        ))}
        <circle className="cover-focus" cx={cx} cy={cy} r={9} />
      </svg>
    );
  }

  if (variant === 2) {
    const dots: { x: number; y: number; radius: number; opacity: number }[] = [];

    for (let row = 0; row < 12; row += 1) {
      for (let col = 0; col < 16; col += 1) {
        const x = 8 + col * 15;
        const y = 10 + row * 14;
        const distance = Math.hypot(x - cx, y - cy);
        const radius = 4.4 - distance / 42;
        if (radius > 0.45) {
          dots.push({
            x,
            y,
            radius,
            opacity: Math.min(0.75, radius / 3.4),
          });
        }
      }
    }

    return (
      <svg
        className="cover-svg"
        viewBox="0 0 240 180"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {dots.map((dot, index) => (
          <circle
            key={index}
            cx={dot.x}
            cy={dot.y}
            r={dot.radius}
            opacity={dot.opacity}
          />
        ))}
        <circle className="cover-focus" cx={cx} cy={cy} r={20} />
      </svg>
    );
  }

  const rings = Array.from({ length: 7 }, (_, index) => {
    const step = index + 1;
    return {
      rx: 22 + step * 15 + ((seed >> (step % 12)) % (step * 6)),
      ry: 15 + step * 10 + ((seed >> ((step + 2) % 12)) % (step * 5)),
      rot: -28 + ((seed >> (step % 9)) % 84) + step * 4,
      opacity: 0.64 - index * 0.072,
    };
  });

  return (
    <svg
      className="cover-svg"
      viewBox="0 0 240 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {rings.map((ring, index) => (
        <ellipse
          key={index}
          cx={cx}
          cy={cy}
          rx={ring.rx}
          ry={ring.ry}
          transform={`rotate(${ring.rot} ${cx} ${cy})`}
          opacity={ring.opacity}
        />
      ))}
      <circle className="cover-focus" cx={cx} cy={cy} r={13} />
    </svg>
  );
}

export function JournalCover({
  journal,
  index,
  issueLabel,
}: {
  journal: JournalDetail;
  index?: number;
  issueLabel?: string | null;
}) {
  const seed = seedFrom(`${journal.slug}:${journal.name}`);
  const abbr = abbreviation(journal.shortName || journal.name);
  const number = String(index ?? 1).padStart(2, "0");
  const coverSrc = mediaHref(journal.coverUrl);
  const style = {
    "--journal-accent": journal.accentColor,
  } as CSSProperties;

  if (coverSrc) {
    return (
      <div className="cover-stage cover-stage-photo" style={style}>
        <span className="stage-index">
          {abbr}&nbsp;/&nbsp;{number}
        </span>
        <img
          className="cover-photo"
          src={coverSrc}
          alt={`${journal.name} cover`}
        />
        <div className="cover-caption">
          {issueLabel || "Journal identity"}
          <br />
          Published cover
        </div>
      </div>
    );
  }

  return (
    <div className="cover-stage" style={style}>
      <span className="stage-index">
        {abbr}&nbsp;/&nbsp;{number}
      </span>
      <div className="cover-stack">
        <div className="cover-underlay" aria-hidden="true">
          <span>{issueLabel || "Journal archive"}</span>
          <b>{abbr}</b>
        </div>
        <div className="journal-cover">
          <span className="cover-spine" aria-hidden="true">
            {abbr}
          </span>
          <div className="cover-head">
            <span className="cover-publisher">Integris Scholarly Publications</span>
            <span className="cover-number">{number}</span>
          </div>
          <div className="cover-art">
            <CoverMotif seed={seed} />
          </div>
          <div
            className="cover-title"
            dangerouslySetInnerHTML={{
              __html: journal.coverTitle || journal.shortName || journal.name,
            }}
          />
          <div className="cover-foot">
            <span>{journal.frequency || "Frequency to be confirmed"}</span>
            <span className="cover-foot-issn">
              {journal.issn ? `ISSN ${journal.issn}` : journal.eissn ? `E-ISSN ${journal.eissn}` : journal.shortName || "Journal"}
            </span>
          </div>
        </div>
      </div>
      <div className="cover-caption">
        {issueLabel || "Journal identity"}
        <br />
        Generative artwork
      </div>
    </div>
  );
}
