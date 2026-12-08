import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NewsList } from "@/components/home/news-list";
import { HeroBanner } from "@/components/home/hero-banner";
import { PeopleSections, hasPeopleSections } from "@/components/home/people-sections";
import { CalendarWidget } from "@/components/home/calendar-widget";
import { AnnouncementsPanel } from "@/components/home/announcements-panel";
import { MyBnkCard } from "@/components/home/my-bnk-card";
import { AutoRefresh } from "@/components/home/auto-refresh";
import { Reveal } from "@/components/ui/reveal";
import { getUpcomingBirthdays } from "@/lib/birthdays";
import { getNewHireWindow } from "@/lib/new-hires";
import { getAppointmentWindow } from "@/lib/appointments";
import { hasBookingAccess } from "@/lib/booking-access";
import { getAppearance } from "@/lib/appearance-db";
import { newYearGreeting } from "@/lib/appearance";
import { getLocale, getDictionary } from "@/lib/i18n";
import { localize } from "@/lib/i18n/content";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: { tab?: string | string[] } }) {
  // «О нас» used to be a tab here (/?tab=about); old links and bookmarks go to its own page now.
  if (searchParams.tab === "about") redirect("/about");

  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const locale = getLocale();
  const dict = getDictionary(locale);

  const hireWindow = getNewHireWindow();
  const appointmentWindow = getAppointmentWindow();

  const [
    newsRows,
    categoryRows,
    bookingRow,
    birthdayRows,
    holidayRows,
    hireRows,
    announcementRows,
    currentUser,
    appointmentRows,
  ] = await Promise.all([
      prisma.news.findMany({
        where: { isPublished: true },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 30,
        include: {
          category: true,
          _count: { select: { likes: true, comments: true } },
          likes: { where: { userId }, select: { id: true } },
        },
      }),
      prisma.newsCategory.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
      prisma.booking.findFirst({
        where: {
          status: "CONFIRMED",
          startTime: { gte: new Date() },
          OR: [{ organizerId: userId }, { participants: { some: { id: userId } } }],
        },
        orderBy: { startTime: "asc" },
        include: { room: true },
      }),
      prisma.employee.findMany({
        where: { birthDate: { not: null } },
        select: {
          id: true,
          fullName: true,
          birthDate: true,
          photoUrl: true,
          email: true,
          phone: true,
          position: { select: { title: true, translations: true } },
        },
      }),
      prisma.holiday.findMany({
        where: { date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
        orderBy: { date: "asc" },
        take: 3,
      }),
      // Only people hired in the last few days (lib/new-hires.ts): a new hire
      // does not stay on the home page forever.
      prisma.employee.findMany({
        where: { hireDate: { gte: hireWindow.from, lt: hireWindow.to } },
        include: { position: true, department: true },
        orderBy: { hireDate: "desc" },
      }),
      prisma.announcement.findMany({
        orderBy: [{ order: "asc" }, { createdAt: "desc" }],
        take: 10,
      }),
      prisma.user.findUnique({
        where: { id: userId },
        include: { employee: { include: { department: true, position: true } } },
      }),
      // "Кадровые назначения" of the last days (lib/appointments.ts), newest first.
      prisma.appointment.findMany({
        where: { appointedAt: { gte: appointmentWindow.from, lt: appointmentWindow.to } },
        include: { employee: { include: { position: true } } },
        orderBy: [{ appointedAt: "desc" }, { createdAt: "desc" }],
      }),
    ]);

  // Everything HR typed in, in the reader's language (Russian where nothing is translated): lib/i18n/content.ts.
  const position = <T extends { title: string; translations: unknown }>(row: T) => localize(row, ["title"], locale);
  const department = <T extends { name: string; translations: unknown }>(row: T) => localize(row, ["name"], locale);
  const news = newsRows.map((item) => ({
    ...localize(item, ["title", "content"], locale),
    category: item.category && localize(item.category, ["name"], locale),
  }));
  const newsCategories = categoryRows.map((category) => localize(category, ["name"], locale));
  const nearestBooking = bookingRow && { ...bookingRow, room: localize(bookingRow.room, ["name"], locale) };
  const employeesWithBirthdays = birthdayRows.map((person) => ({
    ...person,
    position: person.position && position(person.position),
  }));
  const upcomingHolidays = holidayRows.map((holiday) => localize(holiday, ["title"], locale));
  const recentHires = hireRows.map((person) => ({
    ...person,
    position: person.position && position(person.position),
    department: department(person.department),
  }));
  const announcements = announcementRows.map((item) => localize(item, ["title"], locale));
  const appointments = appointmentRows.map((item) => ({
    ...localize(item, ["positionTitle", "departmentName", "note"], locale),
    employee: { ...item.employee, position: item.employee.position && position(item.employee.position) },
  }));

  const upcomingBirthdays = getUpcomingBirthdays(employeesWithBirthdays);
  const ownEmployee = currentUser?.employee ?? null;
  const employee = ownEmployee && {
    ...ownEmployee,
    position: ownEmployee.position && position(ownEmployee.position),
    department: department(ownEmployee.department),
  };
  const canBook = hasBookingAccess({ role: session!.user.role, canBookRooms: currentUser?.canBookRooms });
  // The New Year greeting on the banner, within the period set in Admin -> Оформление.
  const newYear = newYearGreeting(await getAppearance());
  const greeting = newYear ? dict.home.newYear[newYear.kind].replace("{year}", String(newYear.year)) : null;

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <Reveal index={0} className="h-full">
          <HeroBanner
            displayName={session!.user.name ?? ""}
            locale={locale}
            dict={dict.home}
            canBook={canBook}
            greeting={greeting}
          />
        </Reveal>
        {employee && (
          <Reveal index={1} className="h-full">
            <MyBnkCard
              fullName={employee.fullName}
              positionTitle={employee.position?.title ?? null}
              departmentName={employee.department?.name ?? null}
              photoUrl={employee.photoUrl}
              title={dict.home.myBnk.title}
              profileLink={dict.home.myBnk.profileLink}
            />
          </Reveal>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <Reveal index={2}>
          <NewsList
            news={news}
            categories={newsCategories}
            locale={locale}
            title={dict.home.news}
            emptyText={dict.home.noNews}
            newBadge={dict.home.newBadge}
            common={dict.common}
            dict={dict.newsBoard}
          />
        </Reveal>
        <div>
          <Reveal index={3}>
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{dict.home.upcoming}</h2>
          </Reveal>
          <div className="space-y-4">
            <Reveal index={3}>
              <AnnouncementsPanel
                announcements={announcements}
                locale={locale}
                title={dict.home.announcements.title}
                emptyText={dict.home.announcements.empty}
                showMoreLabel={dict.home.announcements.showMore}
                showLessLabel={dict.home.announcements.showLess}
                closeLabel={dict.common.close}
              />
            </Reveal>
            {hasPeopleSections({ hires: recentHires, birthdays: upcomingBirthdays, appointments }) && (
              <Reveal index={4}>
                <PeopleSections
                  hires={recentHires}
                  birthdays={upcomingBirthdays}
                  appointments={appointments}
                  locale={locale}
                  dict={dict.home}
                  employeeModalDict={dict.orgStructure.employeeModal}
                  common={dict.common}
                />
              </Reveal>
            )}
            <Reveal index={5}>
              <CalendarWidget
                holidays={upcomingHolidays}
                booking={nearestBooking}
                locale={locale}
                dict={dict.home}
                canBook={canBook}
              />
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
}
