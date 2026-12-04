export function PageHero({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: string;
  lead: string;
}) {
  return (
    <section className="page-hero" data-reveal>
      <div className="eyebrow">
        <i /> {eyebrow}
      </div>
      <h1 dangerouslySetInnerHTML={{ __html: title }} />
      <p>{lead}</p>
    </section>
  );
}

export function SectionOverline({
  left,
  right,
}: {
  left: string;
  right: string;
}) {
  return (
    <div className="section-overline">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
