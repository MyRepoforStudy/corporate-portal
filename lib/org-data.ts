import { prisma } from "@/lib/prisma";
import { buildOrgData, type OrgData } from "@/lib/org-explorer";

/** The data of the interactive org chart for the org-structure pages (both read the whole structure). */
export async function loadOrgData(): Promise<OrgData | null> {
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
  return buildOrgData(departments, employees, vacancies);
}
