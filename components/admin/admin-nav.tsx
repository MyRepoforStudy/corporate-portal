"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface AdminNavLink {
  href: string;
  label: string;
}

function isCurrent(pathname: string, href: string) {
  // "Обзор" (/admin) is current only on itself; every other section also on its own subpages.
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

/** The section list of the admin panel (app/(portal)/admin/layout.tsx decides which sections a role sees). */
export function AdminNav({ links }: { links: AdminNavLink[] }) {
  const pathname = usePathname() ?? "";

  return (
    <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto md:w-48 md:flex-col">
      {links.map((link) => {
        const current = isCurrent(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors ${
              current
                ? "bg-brand-50 font-medium text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
