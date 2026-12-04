import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin";
import { updatePublisherSettings } from "@/lib/admin-actions";
import { getPublisher } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Publisher settings",
};

export default async function PublisherSettingsPage({
  searchParams,
}: PageProps<"/admin/publisher">) {
  const params = await searchParams;
  await requireStaff();
  const publisher = await getPublisher();

  if (!publisher) {
    return (
      <>
        <header className="admin-page-head">
          <div>
            <p className="admin-kicker">PUBLISHER</p>
            <h1 className="admin-title">
              Publisher <em>settings.</em>
            </h1>
          </div>
        </header>
        <div className="admin-warning">
          No publisher record exists. Run the database seed to create the
          publisher profile.
        </div>
      </>
    );
  }

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">PUBLISHER · NETWORK IDENTITY</p>
          <h1 className="admin-title">
            Publisher <em>settings.</em>
          </h1>
          <p className="admin-lead">
            These details appear on the central journal directory and in shared
            journal chrome. Journal-specific identities are managed per journal.
          </p>
        </div>
      </header>

      {params.saved ? (
        <div className="admin-flash success" role="status">
          Publisher settings saved.
        </div>
      ) : null}
      {params.error ? (
        <div className="admin-flash error" role="alert">
          {String(params.error)}
        </div>
      ) : null}

      <form className="admin-card" action={updatePublisherSettings}>
        <h2>Network profile</h2>
        <p>Public-facing publisher information used across the platform.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="name">Publisher name</label>
            <input id="name" name="name" defaultValue={publisher.name} required />
          </div>
          <div className="admin-field">
            <label htmlFor="contactEmail">Contact email</label>
            <input
              id="contactEmail"
              name="contactEmail"
              type="email"
              defaultValue={publisher.contactEmail ?? ""}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="description">Directory introduction</label>
            <textarea
              id="description"
              name="description"
              defaultValue={publisher.description}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="logoUrl">Logo URL</label>
            <input
              id="logoUrl"
              name="logoUrl"
              defaultValue={publisher.logoUrl ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="websiteUrl">Website URL</label>
            <input
              id="websiteUrl"
              name="websiteUrl"
              defaultValue={publisher.websiteUrl ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="primaryColor">Primary colour</label>
            <input
              id="primaryColor"
              name="primaryColor"
              defaultValue={publisher.primaryColor}
              placeholder="#151712"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="accentColor">Accent colour</label>
            <input
              id="accentColor"
              name="accentColor"
              defaultValue={publisher.accentColor}
              placeholder="#d3f36a"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="footerText">Footer text</label>
            <input
              id="footerText"
              name="footerText"
              defaultValue={publisher.footerText}
            />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save publisher settings
          </button>
          <span className="admin-hint">Changes are recorded in the audit log.</span>
        </div>
      </form>
    </>
  );
}
