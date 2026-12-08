import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocale, getDictionary } from "@/lib/i18n";
import { getVacancySettings } from "@/lib/vacancy-settings-db";
import { getVacancyInfo } from "@/lib/vacancy-info-db";
import { localizeVacancyInfo, visibleVacancyInfo } from "@/lib/vacancy-info-types";
import { localize, localizeStaff } from "@/lib/i18n/content";
import { localizeDepartment } from "@/lib/i18n/department";
import { isEmailConfigured } from "@/lib/email";
import { startOfUtcDay } from "@/lib/job-postings";
import { applicantFromUser } from "@/lib/vacancy-email";
import { VacanciesBoard } from "@/components/vacancies/vacancies-board";

export const dynamic = "force-dynamic";

// Internal vacancies: every signed-in employee sees the open ones and can send a resume to HR.
// Nothing on this page depends on who applied for what - the portal does not know it.
export default async function VacanciesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const locale = getLocale();
  const dict = getDictionary(locale);

  const [postings, settings, user, { info }] = await Promise.all([
    prisma.jobPosting.findMany({
      where: { isOpen: true, OR: [{ closesAt: null }, { closesAt: { gte: startOfUtcDay() } }] },
      include: { department: { select: { name: true, icon: true, translations: true } } },
      orderBy: { createdAt: "desc" },
    }),
    getVacancySettings(),
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: { employee: { include: { position: true, department: true } } },
    }),
    getVacancyInfo(),
  ]);
  if (!user) redirect("/login");

  // Everything HR typed in the reader's language; the e-mail to HR is built on the server in Russian.
  return (
    <VacanciesBoard
      postings={postings.map((row) => {
        const posting = localize(row, ["title", "description", "location"], locale);
        const department = posting.department ? localizeDepartment(posting.department, locale) : null;
        return {
          id: posting.id,
          title: posting.title,
          description: posting.description,
          location: posting.location,
          closesAt: posting.closesAt?.toISOString() ?? null,
          createdAt: posting.createdAt.toISOString(),
          department: department ? { name: department.name, icon: department.icon } : null,
          imageUrl: posting.imageUrl,
        };
      })}
      canApply={Boolean(settings.hrEmail) && isEmailConfigured()}
      applicant={applicantFromUser({ ...user, employee: localizeStaff(user.employee, locale) })}
      locale={locale}
      dict={dict.vacancies}
      common={dict.common}
      info={visibleVacancyInfo(localizeVacancyInfo(info, locale))}
    />
  );
}
