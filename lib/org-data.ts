import { prisma } from "@/lib/prisma";
import { buildOrgData, type OrgData } from "@/lib/org-explorer";
import { localize, localizeStaff } from "@/lib/i18n/content";
import { localizeDepartment } from "@/lib/i18n/department";
import type { Locale } from "@/lib/i18n";

/**
 * The data of the interactive org chart for the org-structure pages (both read the whole structure), with the
 * names of departments and positions, the side panel texts and the vacancy notes in the reader's language.
 */
export async function loadOrgData(locale: Locale): Promise<OrgData | null> {
  const [departments, employees, vacancies] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.employee.findMany({
      // The order the heads are picked in: the most senior first (lib/org-tree.ts headAmong).
      include: { position: true, workplace: true },
      orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
    }),
    prisma.vacancy.findMany({
      include: { position: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return buildOrgData(
    departments.map((department) => localizeDepartment(department, locale)),
    employees.map((employee) => localizeStaff(employee, locale)),
    vacancies.map((vacancy) => localizeStaff(localize(vacancy, ["note"], locale), locale))
  );
}
