"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";

// "Админ-панель" in the header (the header shows it to ADMIN and HR only). Lit while an admin page is open;
// only the shield below xl, where the header has no room for the label. Phones (below sm) have the item in the
// profile menu instead.
export function AdminPanelLink({ label }: { label: string }) {
  const pathname = usePathname() ?? "";
  const active = pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <Link
      href="/admin"
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`hidden h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border text-sm transition sm:inline-flex xl:w-auto xl:px-3 ${
        active
          ? "border-brand-600 bg-brand-600 font-medium text-white"
          : "border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900"
      }`}
    >
      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden whitespace-nowrap xl:inline">{label}</span>
    </Link>
  );
}
