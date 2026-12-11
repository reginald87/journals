import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleFileKind, ArticleStatus } from "@prisma/client";
import { requireJournalAccess } from "@/lib/admin";
import {
  createArticleAuthor,
  createArticleFile,
  deleteArticle,
  deleteArticleAuthor,
  deleteArticleFile,
  updateArticle,
  updateArticleAuthor,
  updateArticleFile,
  uploadArticleFile,
} from "@/lib/content-actions";
import { db } from "@/lib/db";
import { articleFileHref, isScheduledPublication } from "@/lib/publishing";

export const metadata: Metadata = {
  title: "Edit article",
};

function dateInput(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function parseKeywords(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String).join(", ") : "";
  } catch {
    return value;
  }
}

function issueLabel(issue: {
  title: string;
  volume: number | null;
  number: number | null;
  year: number;
}) {
  if (issue.title) return issue.title;
  const volume = issue.volume ? `Vol. ${issue.volume}` : null;
  const number = issue.number ? `No. ${issue.number}` : null;
  return [volume, number, issue.year].filter(Boolean).join(" · ");
}

export default async function EditArticlePage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/articles/[articleId]">) {
  const { slug, articleId } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const [article, issues, sections] = await Promise.all([
    db.article.findFirst({
      where: { id: articleId, journalId: journal.id },
      include: {
        authors: { orderBy: { sortOrder: "asc" } },
        files: { orderBy: { createdAt: "asc" } },
      },
    }),
    db.issue.findMany({
      where: { journalId: journal.id },
      orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
    }),
    db.section.findMany({
      where: { journalId: journal.id },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!article) notFound();

  return (
    <>
      {query.saved ? (
        <div className="admin-flash success" role="status">
          {String(query.saved)}
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <div className="admin-card">
        <h2>Article metrics</h2>
        <p>Public engagement for this article.</p>
        <div className="admin-form-grid">
          <div className="admin-field"><label>Views</label><input value={String((article as { viewCount?: number }).viewCount ?? 0)} readOnly /></div>
          <div className="admin-field"><label>Downloads</label><input value={String((article as { downloadCount?: number }).downloadCount ?? 0)} readOnly /></div>
        </div>
      </div>

      <form className="admin-card" action={updateArticle}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <input type="hidden" name="articleId" value={article.id} />
        <h2>Article record</h2>
        <p>
          This controls the public article page, issue listings, and homepage
          research carousel.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" defaultValue={article.title} required />
          </div>
          <div className="admin-field full">
            <label htmlFor="abstract">Abstract</label>
            <textarea id="abstract" name="abstract" defaultValue={article.abstract} />
          </div>
          <div className="admin-field full">
            <label htmlFor="keywords">Keywords</label>
            <input
              id="keywords"
              name="keywords"
              defaultValue={parseKeywords(article.keywords)}
              placeholder="Comma or line separated"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="issueId">Issue</label>
            <select id="issueId" name="issueId" defaultValue={article.issueId ?? ""}>
              <option value="">Unassigned</option>
              {issues.map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issueLabel(issue)}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="sectionId">Section</label>
            <select id="sectionId" name="sectionId" defaultValue={article.sectionId ?? ""}>
              <option value="">Unassigned</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={article.status}>
              {Object.values(ArticleStatus).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="publishedAt">Publication date</label>
            <input
              id="publishedAt"
              name="publishedAt"
              type="date"
              defaultValue={dateInput(article.publishedAt)}
            />
            <span className="hint">
              {article.status === ArticleStatus.PUBLISHED &&
              isScheduledPublication(article.publishedAt)
                ? "Scheduled: this article stays off the public site until this date. The release job emails its authors when it goes live."
                : "Future dates delay public visibility and author notification until that date."}
            </span>
          </div>
          <div className="admin-field">
            <label htmlFor="doi">DOI</label>
            <input id="doi" name="doi" defaultValue={article.doi ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="language">Language</label>
            <input id="language" name="language" defaultValue={article.language} />
          </div>
          <div className="admin-field">
            <label htmlFor="startPage">Start page</label>
            <input id="startPage" name="startPage" defaultValue={article.startPage ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="endPage">End page</label>
            <input id="endPage" name="endPage" defaultValue={article.endPage ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="license">License</label>
            <input id="license" name="license" defaultValue={article.license ?? ""} />
          </div>
          <div className="admin-field">
            <label htmlFor="pdfUrl">PDF URL</label>
            <input id="pdfUrl" name="pdfUrl" defaultValue={article.pdfUrl ?? ""} />
          </div>
          <div className="admin-field full">
            <label className="admin-checkbox">
              <input type="checkbox" name="isFeatured" defaultChecked={article.isFeatured} />
              <span>Feature in the network latest-research carousel</span>
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save article
          </button>
          <button className="admin-button danger" type="submit" formAction={deleteArticle}>
            Delete article
          </button>
        </div>
      </form>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Authors</h2>
          <span>{article.authors.length} author{article.authors.length === 1 ? "" : "s"}</span>
        </div>
        {article.authors.length ? (
          <div className="admin-editorial-list">
            {article.authors.map((author) => (
              <details className="admin-editorial-item" key={author.id}>
                <summary>
                  {author.name}
                  <span>
                    {author.isCorresponding ? "Corresponding" : "Author"}
                    {author.affiliation ? ` · ${author.affiliation}` : ""}
                  </span>
                </summary>
                <form action={updateArticleAuthor}>
                  <input type="hidden" name="journalSlug" value={journal.slug} />
                  <input type="hidden" name="articleId" value={article.id} />
                  <input type="hidden" name="authorId" value={author.id} />
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor={`author-name-${author.id}`}>Name</label>
                      <input id={`author-name-${author.id}`} name="name" defaultValue={author.name} required />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`author-email-${author.id}`}>Email</label>
                      <input id={`author-email-${author.id}`} name="email" type="email" defaultValue={author.email ?? ""} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`author-affiliation-${author.id}`}>Affiliation</label>
                      <input id={`author-affiliation-${author.id}`} name="affiliation" defaultValue={author.affiliation} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`author-orcid-${author.id}`}>ORCID</label>
                      <input id={`author-orcid-${author.id}`} name="orcid" defaultValue={author.orcid ?? ""} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`author-order-${author.id}`}>Sort order</label>
                      <input id={`author-order-${author.id}`} name="sortOrder" type="number" defaultValue={author.sortOrder} />
                    </div>
                    <div className="admin-field">
                      <label className="admin-checkbox">
                        <input type="checkbox" name="isCorresponding" defaultChecked={author.isCorresponding} />
                        <span>Corresponding author</span>
                      </label>
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button className="admin-button" type="submit">Save author</button>
                    <button className="admin-button danger" type="submit" formAction={deleteArticleAuthor}>Remove</button>
                  </div>
                </form>
              </details>
            ))}
          </div>
        ) : (
          <p className="admin-empty">No authors have been added to this article yet.</p>
        )}

        <form className="admin-card" action={createArticleAuthor}>
          <input type="hidden" name="journalSlug" value={journal.slug} />
          <input type="hidden" name="articleId" value={article.id} />
          <h2>Add author</h2>
          <div className="admin-form-grid">
            <div className="admin-field"><label htmlFor="author-name">Name</label><input id="author-name" name="name" required /></div>
            <div className="admin-field"><label htmlFor="author-email">Email</label><input id="author-email" name="email" type="email" /></div>
            <div className="admin-field"><label htmlFor="author-affiliation">Affiliation</label><input id="author-affiliation" name="affiliation" /></div>
            <div className="admin-field"><label htmlFor="author-orcid">ORCID</label><input id="author-orcid" name="orcid" /></div>
            <div className="admin-field"><label htmlFor="author-sortOrder">Sort order</label><input id="author-sortOrder" name="sortOrder" type="number" defaultValue={article.authors.length} /></div>
            <div className="admin-field"><label className="admin-checkbox"><input type="checkbox" name="isCorresponding" /><span>Corresponding author</span></label></div>
          </div>
          <div className="admin-form-actions"><button className="admin-button" type="submit">Add author</button></div>
        </form>
      </section>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Files</h2>
          <span>{article.files.length} file{article.files.length === 1 ? "" : "s"}</span>
        </div>
        {article.files.length ? (
          <div className="admin-editorial-list">
            {article.files.map((file) => (
              <details className="admin-editorial-item" key={file.id}>
                <summary>
                  {file.fileName}
                  <span>{file.kind} · {file.isPublic ? "Public" : "Private"}</span>
                </summary>
                <p>
                  <a
                    className="admin-link"
                    href={articleFileHref(file)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open file
                  </a>
                  {file.size ? (
                    <span className="admin-hint">
                      {" "}
                      · {Math.max(1, Math.round(file.size / 1024))} KB
                    </span>
                  ) : null}
                </p>
                <form action={updateArticleFile}>
                  <input type="hidden" name="journalSlug" value={journal.slug} />
                  <input type="hidden" name="articleId" value={article.id} />
                  <input type="hidden" name="fileId" value={file.id} />
                  <div className="admin-form-grid">
                    <div className="admin-field"><label htmlFor={`file-name-${file.id}`}>File name</label><input id={`file-name-${file.id}`} name="fileName" defaultValue={file.fileName} required /></div>
                    <div className="admin-field"><label htmlFor={`file-kind-${file.id}`}>Kind</label>
                      <select id={`file-kind-${file.id}`} name="kind" defaultValue={file.kind}>
                        {Object.values(ArticleFileKind).map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                      </select>
                    </div>
                    <div className="admin-field full"><label htmlFor={`file-key-${file.id}`}>File URL / storage key</label><input id={`file-key-${file.id}`} name="storageKey" defaultValue={file.storageKey} required /></div>
                    <div className="admin-field"><label htmlFor={`file-mime-${file.id}`}>MIME type</label><input id={`file-mime-${file.id}`} name="mimeType" defaultValue={file.mimeType ?? ""} /></div>
                    <div className="admin-field"><label className="admin-checkbox"><input type="checkbox" name="isPublic" defaultChecked={file.isPublic} /><span>Publicly accessible</span></label></div>
                  </div>
                  <div className="admin-form-actions">
                    <button className="admin-button" type="submit">Save file</button>
                    <button className="admin-button danger" type="submit" formAction={deleteArticleFile}>Remove</button>
                  </div>
                </form>
              </details>
            ))}
          </div>
        ) : (
          <p className="admin-empty">No files have been attached to this article yet.</p>
        )}

        <form className="admin-card" action={uploadArticleFile}>
          <input type="hidden" name="journalSlug" value={journal.slug} />
          <input type="hidden" name="articleId" value={article.id} />
          <h2>Upload file</h2>
          <p>Upload the published PDF, full text, or supplementary material. Files are stored privately and served through the article file route.</p>
          <div className="admin-form-grid">
            <div className="admin-field full"><label htmlFor="upload-file">File</label><input id="upload-file" name="file" type="file" required /></div>
            <div className="admin-field"><label htmlFor="upload-file-name">Display name</label><input id="upload-file-name" name="fileName" placeholder="Defaults to the uploaded file name" /></div>
            <div className="admin-field"><label htmlFor="upload-kind">Kind</label>
              <select id="upload-kind" name="kind" defaultValue={ArticleFileKind.PDF}>
                {Object.values(ArticleFileKind).map((kind) => <option key={kind} value={kind}>{kind}</option>)}
              </select>
            </div>
            <div className="admin-field"><label className="admin-checkbox"><input type="checkbox" name="isPublic" defaultChecked /><span>Publicly accessible</span></label></div>
          </div>
          <div className="admin-form-actions"><button className="admin-button" type="submit">Upload file</button></div>
        </form>

        <form className="admin-card" action={createArticleFile}>
          <input type="hidden" name="journalSlug" value={journal.slug} />
          <input type="hidden" name="articleId" value={article.id} />
          <h2>Add file by URL</h2>
          <div className="admin-form-grid">
            <div className="admin-field"><label htmlFor="file-name">File name</label><input id="file-name" name="fileName" required /></div>
            <div className="admin-field"><label htmlFor="file-kind">Kind</label>
              <select id="file-kind" name="kind" defaultValue={ArticleFileKind.PDF}>
                {Object.values(ArticleFileKind).map((kind) => <option key={kind} value={kind}>{kind}</option>)}
              </select>
            </div>
            <div className="admin-field full"><label htmlFor="file-key">File URL / storage key</label><input id="file-key" name="storageKey" required placeholder="https://..." /></div>
            <div className="admin-field"><label htmlFor="file-mime">MIME type</label><input id="file-mime" name="mimeType" placeholder="application/pdf" /></div>
            <div className="admin-field"><label className="admin-checkbox"><input type="checkbox" name="isPublic" defaultChecked /><span>Publicly accessible</span></label></div>
          </div>
          <div className="admin-form-actions"><button className="admin-button" type="submit">Add file URL</button></div>
        </form>
      </section>
    </>
  );
}
