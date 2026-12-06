import type { Metadata } from "next";
import { requirePublisherAdmin } from "@/lib/admin";
import { deleteMedia, replaceMedia, uploadMedia } from "@/lib/media-actions";
import { getMediaUsage } from "@/lib/media-usage";
import { mediaHref } from "@/lib/media";
import { listStorageFiles } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Media library",
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function MediaLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const query = await searchParams;
  await requirePublisherAdmin();
  const [files, usage] = await Promise.all([
    listStorageFiles("media"),
    getMediaUsage(),
  ]);
  const assets = files
    .map((file) => ({
      ...file,
      usage: usage.get(file.key) ?? [],
    }))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">PUBLISHER · MEDIA</p>
          <h1 className="admin-title">
            Media <em>library.</em>
          </h1>
          <p className="admin-lead">
            Upload shared imagery, replace files in place, and see where each
            asset is used before deleting it.
          </p>
        </div>
      </header>

      {query.saved ? (
        <div className="admin-flash success" role="status">
          {query.saved}
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {query.error}
        </div>
      ) : null}

      <form className="admin-card" action={uploadMedia}>
        <h2>Upload media</h2>
        <p>
          Images are stored under <code>media/library</code>. Allowed formats:
          JPG, PNG, WebP, GIF, or AVIF, up to 8 MB.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="file">Image file</label>
            <input
              id="file"
              name="file"
              type="file"
              required
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Upload image
          </button>
        </div>
      </form>

      <section className="admin-card">
        <h2>Library ({assets.length})</h2>
        <p>
          Deleting is blocked while an asset is referenced. Replace a file to
          update every place it appears without changing its URL.
        </p>

        {assets.length ? (
          <div className="admin-media-grid">
            {assets.map((asset) => (
              <figure className="admin-media-item" key={asset.key}>
                <img src={mediaHref(asset.key) ?? ""} alt="" />
                <figcaption>
                  <span className="admin-media-meta">{asset.key}</span>
                  <span className="admin-media-meta">
                    {formatBytes(asset.size)} ·{" "}
                    {asset.updatedAt.toLocaleDateString()}
                  </span>
                  <div className="admin-media-usage">
                    {asset.usage.length ? (
                      asset.usage.map((entry, index) => (
                        <a href={entry.href} key={`${entry.label}-${index}`}>
                          {entry.label}
                        </a>
                      ))
                    ) : (
                      <span>Not currently used.</span>
                    )}
                  </div>
                  <div className="admin-media-actions">
                    <form action={replaceMedia}>
                      <input type="hidden" name="key" value={asset.key} />
                      <input
                        name="file"
                        type="file"
                        required
                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      />
                      <button
                        className="admin-button secondary"
                        type="submit"
                      >
                        Replace
                      </button>
                    </form>
                    <form action={deleteMedia}>
                      <input type="hidden" name="key" value={asset.key} />
                      <button
                        className="admin-button secondary"
                        type="submit"
                        disabled={asset.usage.length > 0}
                        title={
                          asset.usage.length
                            ? "Remove references before deleting"
                            : undefined
                        }
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p>No media has been uploaded yet.</p>
        )}
      </section>
    </>
  );
}
