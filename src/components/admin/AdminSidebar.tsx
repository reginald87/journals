"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type JournalLink = {
  id: string;
  name: string;
  slug: string;
  isPublished: boolean;
};

function linkClass(pathname: string, href: string, exact = false) {
  const active = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
  return `admin-nav-link${active ? " active" : ""}`;
}

export function AdminSidebar({
  publisherName,
  publisherLogoUrl,
  journals,
  canManageUsers = false,
}: {
  publisherName: string;
  publisherLogoUrl?: string | null;
  journals: JournalLink[];
  canManageUsers?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar">
      <Link href="/admin" className="admin-brand">
        <span className="admin-seal" style={publisherLogoUrl ? { overflow: "hidden", padding: 0 } : undefined}>
          {publisherLogoUrl ? (
            <img
              src={publisherLogoUrl}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            "I"
          )}
        </span>
        <span>
          <b>{publisherName}</b>
          <small>PUBLISHER CMS</small>
        </span>
      </Link>

      <nav className="admin-nav" aria-label="CMS navigation">
        <div className="admin-nav-section">
          <span className="admin-nav-label">Workspace</span>
          <Link href="/admin" className={linkClass(pathname, "/admin", true)}>
            Dashboard
          </Link>
          <Link
            href="/admin/directory"
            className={linkClass(pathname, "/admin/directory")}
          >
            Directory homepage
          </Link>
          <Link
            href="/admin/media"
            className={linkClass(pathname, "/admin/media")}
          >
            Media library
          </Link>
          <Link
            href="/admin/publisher"
            className={linkClass(pathname, "/admin/publisher")}
          >
            Publisher settings
          </Link>
          <Link
            href="/admin/payments"
            className={linkClass(pathname, "/admin/payments")}
          >
            Payments
          </Link>
          <Link
            href="/admin/account"
            className={linkClass(pathname, "/admin/account")}
          >
            My account
          </Link>

          <Link
            href="/admin/contacts"
            className={linkClass(pathname, "/admin/contacts")}
          >
            Contact messages
          </Link>
          {canManageUsers ? (
            <>
              <Link href="/admin/users" className={linkClass(pathname, "/admin/users")}>
                Admin users
              </Link>
              <Link href="/admin/audit" className={linkClass(pathname, "/admin/audit")}>
                Audit log
              </Link>
            </>
          ) : null}
        </div>

        <div className="admin-nav-section">
          <span className="admin-nav-label">Journals</span>
          {journals.map((journal) => (
            <Link
              key={journal.id}
              href={`/admin/journals/${journal.slug}`}
              className={linkClass(pathname, `/admin/journals/${journal.slug}`)}
            >
              <span>{journal.name}</span>
              {!journal.isPublished ? (
                <em className="admin-draft-dot" title="Not published" />
              ) : null}
            </Link>
          ))}
        </div>
      </nav>
    </aside>
  );
}
