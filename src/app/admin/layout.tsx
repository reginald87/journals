import type { Metadata } from "next";
import Link from "next/link";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { getAccessibleJournals, requirePublisherAdmin, requireStaff } from "@/lib/admin";
import { isPublisherAdmin } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { mediaHref } from "@/lib/media";
import { getPublisher } from "@/lib/queries";
import "./admin.css";

export const metadata: Metadata = {
  title: {
    default: "Publisher CMS",
    template: "%s · Publisher CMS",
  },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireStaff();
  const [journals, publisher] = await Promise.all([
    getAccessibleJournals(),
    getPublisher(),
  ]);
  const canManageUsers = isPublisherAdmin(user.role);

  return (
    <div className="admin-shell">
      <AdminSidebar
        publisherName={publisher?.name ?? "Integris Scholarly Publications"}
        publisherLogoUrl={mediaHref(publisher?.logoUrl)}
        canManageUsers={canManageUsers}
        journals={journals.map((journal) => ({
          id: journal.id,
          name: journal.name,
          slug: journal.slug,
          isPublished: journal.isPublished,
        }))}
      />
      <div className="admin-main">
        <header className="admin-topbar">
          <Link href="/" className="admin-view-site">
            View directory ↗
          </Link>
          <div className="admin-user">
            <span>
              <b>{user.name}</b>
              <small>
                {user.role.replaceAll("_", " ")} · {user.email}
              </small>
            </span>
            <form action={logout}>
              <button type="submit">Sign out</button>
            </form>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
