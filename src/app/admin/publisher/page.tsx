import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin";
import { updatePublisherSettings } from "@/lib/admin-actions";
import { RichTextField } from "@/components/admin/RichTextField";
import { mediaHref } from "@/lib/media";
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
            <RichTextField
              name="description"
              label="Directory introduction"
              rows={5}
              defaultValue={publisher.description}
              hint="Used as the short introduction on the directory homepage."
            />
          </div>
          <div className="admin-field">
            <label htmlFor="logoFile">Publisher logo</label>
            <input
              id="logoFile"
              name="logoFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Square mark, 512 x 512 px recommended (PNG or WebP, up to 8 MB).
            </span>
            {publisher.logoUrl ? (
              <div className="admin-media-preview">
                <img src={mediaHref(publisher.logoUrl) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeLogo" /> Remove current logo
                </label>
              </div>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor="faviconFile">Favicon / site icon</label>
            <input
              id="faviconFile"
              name="faviconFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml,image/x-icon"
            />
            <span className="admin-hint">
              Square icon (PNG/SVG/ICO/WebP), 32x32+ recommended, up to 8 MB.
            </span>
            {(publisher as { faviconUrl?: string | null }).faviconUrl ? (
              <div className="admin-media-preview">
                <img src={mediaHref((publisher as { faviconUrl?: string | null }).faviconUrl) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeFavicon" /> Remove current favicon
                </label>
              </div>
            ) : null}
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
              placeholder="#172b4d"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="accentColor">Accent colour</label>
            <input
              id="accentColor"
              name="accentColor"
              defaultValue={publisher.accentColor}
              placeholder="#c5a45e"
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
