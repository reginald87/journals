import type { ReactNode } from "react";
import type { JournalDetail } from "@/lib/queries";
import { getJournalPage } from "@/lib/queries";
import { mediaHref } from "@/lib/media";
import { withBase } from "@/lib/site";
import { PageHero, SectionOverline } from "./PageHero";
import { RichContent } from "@/components/RichContent";
import { ImageCarousel } from "@/components/media/ImageCarousel";

type SideLink = { label: string; href: string };

function parseSettings(value: string) {
  try {
    return JSON.parse(value || "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function JournalCmsPage({
  journal,
  basePath,
  slug,
  eyebrow,
  title,
  lead,
  sectionLeft,
  sectionRight,
  sideLinks,
  children,
  fallback,
}: {
  journal: JournalDetail;
  basePath: string;
  slug: string;
  eyebrow: string;
  title: string;
  lead: string;
  sectionLeft: string;
  sectionRight: string;
  sideLinks: SideLink[];
  children?: ReactNode;
  fallback?: ReactNode;
}) {
  const page = await getJournalPage(journal.id, slug);

  return (
    <main className="container">
      <PageHero eyebrow={eyebrow} title={title} lead={page?.excerpt || lead} />
      <SectionOverline left={sectionLeft} right={sectionRight} />
      <section className="page-body">
        <aside className="side-index">
          <span>ON THIS PAGE</span>
          {sideLinks.map((link) => (
            <a key={link.label} href={link.href}>
              {link.label}
            </a>
          ))}
          <a href={withBase(basePath, "archives")}>Past issues ?</a>
        </aside>
        <article className="body-copy">
          {children}

          {page?.body ? (
            <div dangerouslySetInnerHTML={{ __html: page.body }} />
          ) : null}

          {page?.blocks.map((block) => {
            if (!block.isVisible) return null;
            const settings = parseSettings(block.settings);
            if (block.kind === "CALLOUT") {
              return (
                <section key={block.id} className="cms-callout">
                  {block.heading ? <h2>{block.heading}</h2> : null}
                  <RichContent html={block.body} />
                </section>
              );
            }
            if (block.kind === "CTA") {
              const label = typeof settings.buttonLabel === "string" ? settings.buttonLabel : "";
              const hrefRaw = typeof settings.buttonHref === "string" ? settings.buttonHref : "";
              const href = /^(https?:|mailto:|#|\/)/.test(hrefRaw) ? hrefRaw : withBase(basePath, hrefRaw);
              return (
                <section key={block.id} className="cms-cta">
                  {block.heading ? <h2>{block.heading}</h2> : null}
                  <RichContent html={block.body} />
                  {label && hrefRaw ? <a className="button-dark" href={href}>{label}</a> : null}
                </section>
              );
            }
            if (block.kind === "LINK_LIST") {
              const links = Array.isArray(settings.links) ? settings.links : [];
              return (
                <section key={block.id}>
                  {block.heading ? <h2>{block.heading}</h2> : null}
                  <ul className="cms-link-list">
                    {links.map((item, i) => {
                      const rec = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
                      const label = typeof rec?.label === "string" ? rec.label : "";
                      const hrefRaw = typeof rec?.href === "string" ? rec.href : "";
                      const href = /^(https?:|mailto:|#|\/)/.test(hrefRaw) ? hrefRaw : withBase(basePath, hrefRaw);
                      return label && hrefRaw ? <li key={i}><a href={href}>{label}</a></li> : null;
                    })}
                  </ul>
                </section>
              );
            }
            if (block.kind === "IMAGE") {
              const key = typeof settings.imageKey === "string" ? settings.imageKey : "";
              const alt = typeof settings.alt === "string" ? settings.alt : "";
              const caption = typeof settings.caption === "string" ? settings.caption : "";
              const src = key.startsWith("media/") ? mediaHref(key) : key;
              return src ? (
                <figure key={block.id} className="cms-image">
                  <img src={src} alt={alt} />
                  {caption ? <figcaption>{caption}</figcaption> : null}
                </figure>
              ) : null;
            }
            if (block.kind === "CAROUSEL") {
              const images = Array.isArray(settings.images)
                ? settings.images
                    .map((item) => {
                      const rec = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
                      const key = typeof rec?.key === "string" ? rec.key : "";
                      return key
                        ? { key, alt: typeof rec?.alt === "string" ? rec.alt : "", caption: typeof rec?.caption === "string" ? rec.caption : "", focalX: typeof rec?.focalX === "number" ? rec.focalX : 50, focalY: typeof rec?.focalY === "number" ? rec.focalY : 35 }
                        : null;
                    })
                    .filter((v) => Boolean(v))
                : [];
              const interval = typeof settings.interval === "number" ? settings.interval : 6000;
              return images.length ? (
                <section key={block.id} className="cms-carousel">
                  {block.heading ? <h2>{block.heading}</h2> : null}
                  <ImageCarousel images={images as {key:string;alt:string;caption:string;focalX:number;focalY:number}[]} label={block.heading || "Page carousel"} interval={interval} className="journal-hero-carousel" />
                </section>
              ) : null;
            }
            return block.heading || block.body ? (
              <section key={block.id}>
                {block.heading ? <h2>{block.heading}</h2> : null}
                <RichContent html={block.body} />
              </section>
            ) : null;
          })}

          {!page?.body && !page?.blocks.length ? (fallback ?? (!children ? <p className="large-copy">This information is being prepared by the editorial office. Please check back soon or contact the journal for guidance.</p> : null)) : null}

          {page?.updatedAt ? (
            <p className="page-updated">
              Last updated{" "}
              {new Intl.DateTimeFormat("en", {
                dateStyle: "long",
              }).format(page.updatedAt)}
            </p>
          ) : null}
        </article>
      </section>
    </main>
  );
}