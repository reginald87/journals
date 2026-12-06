import type { ReactNode } from "react";
import type { JournalDetail } from "@/lib/queries";
import { getJournalPage } from "@/lib/queries";
import { withBase } from "@/lib/site";
import { PageHero, SectionOverline } from "./PageHero";

type SideLink = { label: string; href: string };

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
          <a href={withBase(basePath, "archives")}>Past issues →</a>
        </aside>
        <article className="body-copy">
          {children}

          {page?.body ? (
            <div dangerouslySetInnerHTML={{ __html: page.body }} />
          ) : (
            <div className="editor-placeholder">
              The editorial office will add approved content for this page.
            </div>
          )}

          {page?.blocks.map((block) =>
            block.heading || block.body ? (
              <section key={block.id}>
                {block.heading ? <h2>{block.heading}</h2> : null}
                {block.body ? (
                  <div dangerouslySetInnerHTML={{ __html: block.body }} />
                ) : null}
              </section>
            ) : null,
          )}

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
