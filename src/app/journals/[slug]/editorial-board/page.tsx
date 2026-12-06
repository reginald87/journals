import { notFound } from "next/navigation";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { getJournalContext } from "@/lib/journal-context";
import { mediaHref } from "@/lib/media";
import { getEditorialTeam } from "@/lib/queries";

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default async function EditorialBoardPage({
  params,
}: PageProps<"/journals/[slug]/editorial-board">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const team = await getEditorialTeam(journal.id);

  const grouped = team.reduce<Record<string, typeof team>>((acc, member) => {
    acc[member.role] = acc[member.role] ? [...acc[member.role], member] : [member];
    return acc;
  }, {});

  return (
    <main className="container">
      <PageHero
        eyebrow="EDITORIAL LEADERSHIP"
        title="The people<br><em>behind the journal.</em>"
        lead="Meet the editors responsible for the journal's scholarly direction and editorial decisions."
      />
      <SectionOverline
        left="03 — EDITORIAL TEAM"
          right={team.length ? "EDITOR APPROVED" : "EDITORIAL CONTENT PENDING"}
      />
      <section className="page-body">
        <aside className="side-index">
          <span>EDITORIAL TEAM</span>
          {Object.keys(grouped).map((role) => (
            <a key={role} href={`#${slugify(role)}`}>
              {role}
            </a>
          ))}
          <a href="#contact">Editorial office</a>
          <a href={`${basePath || ""}/authors`}>Author guidelines →</a>
        </aside>
        <article className="body-copy">
          {team.length ? (
            Object.entries(grouped).map(([role, members]) => (
              <section key={role} id={slugify(role)}>
                <h2>{role}</h2>
                <div className="editorial-grid">
                  {members.map((member) => (
                    <div className="editorial-card" key={member.id}>
                      {member.photoUrl ? (
                        <img
                          className="editorial-photo"
                          src={mediaHref(member.photoUrl) ?? ""}
                          alt={member.name}
                        />
                      ) : null}
                      <h3>{member.name}</h3>
                      <div className="editorial-role">{member.role}</div>
                      {member.affiliation ? (
                        <div className="editorial-affiliation">
                          {member.affiliation}
                        </div>
                      ) : null}
                      {member.bio ? <p>{member.bio}</p> : null}
                      {member.email ? (
                        <p>
                          <a href={`mailto:${member.email}`}>{member.email}</a>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ))
          ) : (
            <>
              <h2 id="board">Editorial board</h2>
              <p className="large-copy">
                Board members and their institutional affiliations will be
                listed here after confirmation.
              </p>
              <div className="editor-placeholder">
                The editorial office will add approved editorial team members, roles, and
                AFFILIATIONS
              </div>
            </>
          )}

          <section id="contact">
            <h2>Editorial office</h2>
            {journal.contactEmail ? (
              <p>
                Contact the editorial office at{" "}
                <a href={`mailto:${journal.contactEmail}`}>
                  {journal.contactEmail}
                </a>
                .
              </p>
            ) : (
              <>
                <p>
                  Provide the journal&apos;s official editorial office email
                  address and contact guidance.
                </p>
                <div className="editor-placeholder">
                  The editorial office will add the journal contact email.
                </div>
              </>
            )}
          </section>
        </article>
      </section>
    </main>
  );
}
