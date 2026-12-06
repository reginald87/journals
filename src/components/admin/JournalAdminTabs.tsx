"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function JournalAdminTabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  const base = `/admin/journals/${slug}`;
  const tabs = [
    { label: "Overview", href: base, exact: true },
    { label: "Submissions", href: `${base}/submissions` },
    { label: "Issues", href: `${base}/issues` },
    { label: "Articles", href: `${base}/articles` },
    { label: "Sections", href: `${base}/sections` },
    { label: "Pages", href: `${base}/pages` },
    { label: "Navigation", href: `${base}/navigation` },
    { label: "Editorial board", href: `${base}/editorial` },
    { label: "Team", href: `${base}/team` },
  ];

  return (
    <nav className="admin-tabs" aria-label="Journal settings">
      {tabs.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`admin-tab${active ? " active" : ""}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
