import { prisma } from "@/lib/prisma";
import { startOfUtcDay } from "@/lib/job-postings";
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

  const cards = [
    { label: "Пользователи портала", value: users },
    { label: "Сотрудники в оргструктуре", value: employees },
    { label: "Отделов", value: departments },
    { label: "Вакантных ставок в оргструктуре", value: vacancies },
    { label: "Вакансий на доске", value: jobPostings },
    { label: "Переговорные комнаты", value: rooms },
    { label: "Предстоящие брони", value: upcomingBookings },
    { label: "Новости", value: news },
    { label: "Материалы обучения", value: trainingMaterials },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Обзор</h1>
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
