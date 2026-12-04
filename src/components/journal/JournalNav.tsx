"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
  id: string;
  label: string;
  href: string;
  isExternal: boolean;
  children: { id: string; label: string; href: string; isExternal: boolean }[];
};

export function JournalNav({
  items,
  basePath,
}: {
  items: NavItem[];
  basePath: string;
}) {
  const pathname = usePathname() ?? "/";

  function resolveHref(href: string, isExternal: boolean) {
    if (isExternal || /^(https?:|mailto:|tel:|#)/.test(href)) return href;
    const clean = href.replace(/^\/+/, "");
    if (!clean) return basePath || "/";
    return basePath ? `${basePath}/${clean}` : `/${clean}`;
  }

  function isActive(href: string) {
    const resolved = resolveHref(href, false);
    if (resolved === "/" || resolved === basePath) {
      return pathname === "/" || pathname === basePath;
    }
    return pathname === resolved || pathname.startsWith(`${resolved}/`);
  }

  return (
    <nav className="mainnav" aria-label="Journal navigation">
      <div className="container nav-inner">
        {items.map((item) => {
          const href = resolveHref(item.href, item.isExternal);
          const className = isActive(item.href) ? "active" : undefined;

          if (item.isExternal) {
            return (
              <a key={item.id} href={href} className={className}>
                {item.label}
              </a>
            );
          }

          return (
            <Link key={item.id} href={href} className={className}>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
