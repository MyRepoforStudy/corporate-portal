import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminNav } from "@/components/admin/admin-nav";

const ADMIN_LINKS = [
  { href: "/admin", label: "Обзор", adminOnly: false },
  { href: "/admin/news", label: "Новости", adminOnly: false },
  { href: "/admin/announcements", label: "Объявления", adminOnly: false },
  { href: "/admin/vacancies", label: "Вакансии", adminOnly: false },
  { href: "/admin/about", label: "О нас", adminOnly: false },
  { href: "/admin/compass", label: "Компас новичка", adminOnly: false },
  { href: "/admin/training", label: "Обучение", adminOnly: false },
  { href: "/admin/departments", label: "Отделы", adminOnly: false },
  { href: "/admin/positions", label: "Должности", adminOnly: false },
  { href: "/admin/employees", label: "Сотрудники", adminOnly: false },
  { href: "/admin/appointments", label: "Кадровые назначения", adminOnly: false },
  { href: "/admin/rooms", label: "Переговорные", adminOnly: false },
  { href: "/admin/import", label: "Импорт", adminOnly: false },
  { href: "/admin/resource-links", label: "Ресурсы", adminOnly: true },
  { href: "/admin/bookings", label: "Бронирования", adminOnly: true },
  { href: "/admin/users", label: "Пользователи", adminOnly: true },
  { href: "/admin/kb", label: "База знаний", adminOnly: true },
  { href: "/admin/appearance", label: "Оформление", adminOnly: true },
  { href: "/admin/suggestions", label: "Предложения", adminOnly: true },
  { href: "/admin/audit-log", label: "Журнал", adminOnly: true },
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
  const links = ADMIN_LINKS.filter((link) => isAdmin || !link.adminOnly);

  return (
    <div className="flex flex-col gap-6 md:flex-row">
      <AdminNav links={links} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
