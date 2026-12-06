export function PageHero({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: string;
  lead: string;
}) {
  const html = /<\/?[a-z][\s\S]*>/i.test(lead)
    ? lead
    : `<p>${lead.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
  return (
    <section className="page-hero" data-reveal>
      <div className="eyebrow">
        <i /> {eyebrow}
      </div>
      <h1 dangerouslySetInnerHTML={{ __html: title }} />
      <div className="hero-lead" dangerouslySetInnerHTML={{ __html: html }} />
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