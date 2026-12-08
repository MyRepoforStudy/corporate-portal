import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";
import { getAdminDictionary, type AdminDictionary } from "@/lib/i18n/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminI18nProvider } from "@/components/admin/admin-i18n";

const ADMIN_LINKS: { href: string; key: keyof AdminDictionary["nav"]; adminOnly: boolean }[] = [
  { href: "/admin", key: "overview", adminOnly: false },
  { href: "/admin/news", key: "news", adminOnly: false },
  { href: "/admin/announcements", key: "announcements", adminOnly: false },
  { href: "/admin/vacancies", key: "vacancies", adminOnly: false },
  { href: "/admin/about", key: "about", adminOnly: false },
  { href: "/admin/compass", key: "compass", adminOnly: false },
  { href: "/admin/training", key: "training", adminOnly: false },
  { href: "/admin/departments", key: "departments", adminOnly: false },
  { href: "/admin/positions", key: "positions", adminOnly: false },
  { href: "/admin/employees", key: "employees", adminOnly: false },
  { href: "/admin/appointments", key: "appointments", adminOnly: false },
  { href: "/admin/rooms", key: "rooms", adminOnly: false },
  { href: "/admin/import", key: "import", adminOnly: false },
  { href: "/admin/resource-links", key: "resourceLinks", adminOnly: true },
  { href: "/admin/bookings", key: "bookings", adminOnly: true },
  { href: "/admin/users", key: "users", adminOnly: true },
  { href: "/admin/kb", key: "kb", adminOnly: true },
  { href: "/admin/appearance", key: "appearance", adminOnly: true },
  { href: "/admin/suggestions", key: "suggestions", adminOnly: true },
  { href: "/admin/audit-log", key: "auditLog", adminOnly: true },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "HR")) {
    redirect("/");
  }
  const isAdmin = session.user.role === "ADMIN";
  const locale = getLocale();
  const t = getAdminDictionary(locale);
  const links = ADMIN_LINKS.filter((link) => isAdmin || !link.adminOnly).map((link) => ({
    href: link.href,
    label: t.nav[link.key],
  }));

  return (
    <AdminI18nProvider locale={locale} t={t}>
      <div className="flex flex-col gap-6 md:flex-row">
        <AdminNav links={links} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminI18nProvider>
  );
}
