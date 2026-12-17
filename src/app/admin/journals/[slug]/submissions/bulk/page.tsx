import type { Metadata } from "next";
import Link from "next/link";
import { requireJournalAccess } from "@/lib/admin";
import { db } from "@/lib/db";
import { createBulkInstitutionSubmissions } from "@/lib/bulk-actions";

export const metadata: Metadata = { title: "Bulk manuscript intake" };

export default async function BulkIntakePage({ params, searchParams }: PageProps<"/admin/journals/[slug]/submissions/bulk">) {
  const { slug } = await params;
  const q = await searchParams;
  const { journal } = await requireJournalAccess(slug);
  const sections = await db.section.findMany({ where: { journalId: journal.id }, orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <div className="admin-actions" style={{ marginBottom: 16 }}>
        <Link className="admin-button secondary" href={`/admin/journals/${journal.slug}/submissions`}>← Back to submissions</Link>
      </div>
      {q.error ? <div className="admin-flash error" role="alert">{String(q.error)}</div> : null}
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">{journal.name}</p>
          <h1 className="admin-title">Bulk <em>intake.</em></h1>
          <p className="admin-lead">Create multiple manuscripts for an institution in one batch. Each manuscript becomes a normal submission you can manage, publish manually, and invoice with a payment link.</p>
        </div>
      </header>

      <form className="admin-card" action={createBulkInstitutionSubmissions} encType="multipart/form-data">
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Institution / batch</h2>
        <div className="admin-form-grid">
          <div className="admin-field"><label>Institution name</label><input name="institutionName" required /></div>
          <div className="admin-field"><label>Contact name</label><input name="contactName" /></div>
          <div className="admin-field"><label>Contact email</label><input name="contactEmail" type="email" /></div>
          <div className="admin-field">
            <label>Initial status</label>
            <select name="status" defaultValue="SUBMITTED">
              <option value="SUBMITTED">Submitted</option>
              <option value="EDITORIAL_REVIEW">Editorial review</option>
              <option value="COPYEDITING">Accepted / copyediting</option>
              <option value="PRODUCTION">Production</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Section (optional)</label>
            <select name="sectionId" defaultValue=""><option value="">None</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </div>
          <div className="admin-field full"><label>Notes</label><textarea name="notes" rows={3} placeholder="Internal notes about this batch..." /></div>
        </div>

        <h2 style={{ marginTop: 24 }}>Manuscripts</h2>
        <p className="admin-note">Add as many manuscripts as needed for this institution. Each non-empty title row becomes a submission. Files are optional (can be uploaded later).</p>
        <div id="manuscript-rows">
          {[0,1,2,3,4].map((i) => (
            <div key={i} className="admin-card manuscript-row" style={{ marginTop: 12, padding: 16 }}>
              <h3 style={{ marginTop: 0 }}>Manuscript <span className="row-num">{i + 1}</span></h3>
              <div className="admin-form-grid">
                <div className="admin-field full"><label>Title {i === 0 ? "(required for first row)" : ""}</label><input name="title" {...(i===0?{required:true, minLength:5}:{})} /></div>
                <div className="admin-field"><label>Corresponding author name</label><input name="authorName" /></div>
                <div className="admin-field"><label>Corresponding author email</label><input name="authorEmail" type="email" /></div>
                <div className="admin-field"><label>Affiliation</label><input name="authorAffiliation" /></div>
                <div className="admin-field"><label>Manuscript file</label><input name="manuscript" type="file" accept=".pdf,.doc,.docx,.rtf,.txt" /></div>
                <div className="admin-field full"><label>Abstract</label><textarea name="abstract" rows={3} /></div>
              </div>
            </div>
          ))}
        </div>
        <template id="manuscript-row-template">
          <div className="admin-card manuscript-row" style={{ marginTop: 12, padding: 16 }}>
            <h3 style={{ marginTop: 0 }}>Manuscript <span className="row-num"></span></h3>
            <div className="admin-form-grid">
              <div className="admin-field full"><label>Title</label><input name="title" /></div>
              <div className="admin-field"><label>Corresponding author name</label><input name="authorName" /></div>
              <div className="admin-field"><label>Corresponding author email</label><input name="authorEmail" type="email" /></div>
              <div className="admin-field"><label>Affiliation</label><input name="authorAffiliation" /></div>
              <div className="admin-field"><label>Manuscript file</label><input name="manuscript" type="file" accept=".pdf,.doc,.docx,.rtf,.txt" /></div>
              <div className="admin-field full"><label>Abstract</label><textarea name="abstract" rows={3} /></div>
            </div>
          </div>
        </template>
        <div className="admin-form-actions" style={{ marginTop: 16, gap: 8, display: "flex" }}>
          <button className="admin-button secondary" type="button" id="add-manuscript-row">Add manuscript row</button>
          <button className="admin-button" type="submit">Create batch submissions</button>
        </div>
        <script dangerouslySetInnerHTML={{__html: `(function(){var btn=document.getElementById('add-manuscript-row');var wrap=document.getElementById('manuscript-rows');var tpl=document.getElementById('manuscript-row-template');if(!btn||!wrap||!tpl) return; btn.addEventListener('click',function(){var node=tpl.content.firstElementChild.cloneNode(true); var n=wrap.querySelectorAll('.manuscript-row').length+1; var num=node.querySelector('.row-num'); if(num) num.textContent=n; wrap.appendChild(node); node.scrollIntoView({behavior:'smooth',block:'center'});});})();`}} />
      </form>
    </>
  );
}
