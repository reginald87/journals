import type { Metadata } from "next";
import { requirePublisherAdmin, getAccessibleJournals } from "@/lib/admin";
import { cloneJournal, createJournal } from "@/lib/admin-actions";
import { RichTextField } from "@/components/admin/RichTextField";

export const metadata: Metadata = {
  title: "New journal",
};

export default async function NewJournalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  await requirePublisherAdmin();
  const journals = await getAccessibleJournals();

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">JOURNALS</p>
          <h1 className="admin-title">
            New <em>journal.</em>
          </h1>
          <p className="admin-lead">
            Create a blank journal or clone the public settings and copy from an
            existing title.
          </p>
        </div>
      </header>

      {query.error ? (
        <div className="admin-flash error" role="alert">
          {query.error}
        </div>
      ) : null}

      <form className="admin-card" action={createJournal}>
        <h2>Create journal</h2>
        <p>Creates a draft journal. You can complete the settings after creation.</p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="name">Journal title</label>
            <input id="name" name="name" required />
          </div>
          <div className="admin-field">
            <label htmlFor="shortName">Short name</label>
            <input id="shortName" name="shortName" />
          </div>
          <div className="admin-field">
            <label htmlFor="discipline">Discipline</label>
            <input id="discipline" name="discipline" />
          </div>
          <div className="admin-field">
            <label htmlFor="slug">Slug</label>
            <input id="slug" name="slug" required placeholder="journal-slug" />
          </div>
          <div className="admin-field">
            <label htmlFor="subdomain">Subdomain</label>
            <input id="subdomain" name="subdomain" required placeholder="subdomain" />
          </div>
          <div className="admin-field">
            <label htmlFor="contactEmail">Contact email</label>
            <input id="contactEmail" name="contactEmail" type="email" />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Directory order</label>
            <input id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="admin-field full">
            <label htmlFor="tagline">Tagline</label>
            <input id="tagline" name="tagline" />
          </div>
          <div className="admin-field full">
            <RichTextField name="description" label="Description" rows={5} defaultValue="" />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">Create journal</button>
        </div>
      </form>

      <form className="admin-card" action={cloneJournal}>
        <h2>Clone journal</h2>
        <p>Copies settings, hero/copy, branding, and public content. Issues, articles, pages, navigation, and submissions are not copied.</p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="sourceSlug">Source journal</label>
            <select id="sourceSlug" name="sourceSlug" required defaultValue="">
              <option value="" disabled>Select a journal</option>
              {journals.map((journal) => (
                <option key={journal.id} value={journal.slug}>{journal.name}</option>
              ))}
            </select>
          </div>
          <div className="admin-field full">
            <label htmlFor="cloneName">New title</label>
            <input id="cloneName" name="name" required />
          </div>
          <div className="admin-field">
            <label htmlFor="cloneSlug">New slug</label>
            <input id="cloneSlug" name="slug" required />
          </div>
          <div className="admin-field">
            <label htmlFor="cloneSubdomain">New subdomain</label>
            <input id="cloneSubdomain" name="subdomain" required />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button secondary" type="submit">Clone journal</button>
        </div>
      </form>
    </>
  );
}
