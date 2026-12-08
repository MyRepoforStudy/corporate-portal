import { prisma } from "@/lib/prisma";
import { startOfUtcDay } from "@/lib/job-postings";
import { getLocale } from "@/lib/i18n";
import { getAdminDictionary } from "@/lib/i18n/admin";
import { CountUp } from "@/components/ui/count-up";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [users, employees, departments, vacancies, jobPostings, rooms, upcomingBookings, news, trainingMaterials] =
    await Promise.all([
      prisma.user.count(),
      prisma.employee.count(),
      prisma.department.count(),
      prisma.vacancy.count(),
      prisma.jobPosting.count({
        where: { isOpen: true, OR: [{ closesAt: null }, { closesAt: { gte: startOfUtcDay() } }] },
      }),
      prisma.room.count(),
      prisma.booking.count({ where: { status: "CONFIRMED", startTime: { gte: new Date() } } }),
      prisma.news.count(),
      prisma.trainingMaterial.count({ where: { isPublished: true } }),
    ]);

  const t = getAdminDictionary(getLocale()).overview;
  const cards = [
    { label: t.users, value: users },
    { label: t.employees, value: employees },
    { label: t.departments, value: departments },
    { label: t.vacancies, value: vacancies },
    { label: t.jobPostings, value: jobPostings },
    { label: t.rooms, value: rooms },
    { label: t.upcomingBookings, value: upcomingBookings },
    { label: t.news, value: news },
    { label: t.trainingMaterials, value: trainingMaterials },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{t.title}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((card, i) => (
          <div
            key={card.label}
            className="reveal rounded-lg border border-gray-200 bg-white p-4"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <p className="text-2xl font-semibold text-gray-900">
              <CountUp value={card.value} delay={i * 50 + 100} />
            </p>
            <p className="text-sm text-gray-500">{card.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
