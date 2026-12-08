import { prisma } from "@/lib/prisma";
import { headAmong } from "@/lib/org-tree";
import type { Locale } from "@/lib/i18n";
import { pickText } from "@/lib/i18n/content";

export interface TeamPerson {
  id: string;
  fullName: string;
  positionTitle: string;
  photoUrl: string | null;
  departmentId: string;
}

export interface ProfileTeam {
  departmentId: string;
  manager: TeamPerson | null;
  /** The first colleagues, the most senior first; `total` counts them all. */
  colleagues: TeamPerson[];
  total: number;
}

const SHOWN_COLLEAGUES = 6;

function membersOf(departmentId: string) {
  return prisma.employee.findMany({
    where: { departmentId },
    select: { id: true, fullName: true, photoUrl: true, departmentId: true, position: { select: { title: true, translations: true } } },
    orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
  });
}

type Member = Awaited<ReturnType<typeof membersOf>>[number];

const toPerson = (member: Member, locale: Locale): TeamPerson => ({
  id: member.id,
  fullName: member.fullName,
  positionTitle: pickText(member.position.translations, "title", member.position.title, locale),
  photoUrl: member.photoUrl,
  departmentId: member.departmentId,
});

/**
 * «Руководитель и команда» in the profile: the head of the employee's department, chosen as on the org chart
 * (resolveHead) - for the head themselves, the head of the department above; and the rest of the department.
 * Position titles are in the reader's language.
 */
export async function getProfileTeam(employeeId: string, departmentId: string, locale: Locale = "ru"): Promise<ProfileTeam> {
  const [department, members] = await Promise.all([
    prisma.department.findUnique({ where: { id: departmentId }, select: { parentId: true, headEmployeeId: true } }),
    membersOf(departmentId),
  ]);

  let manager = headAmong(members, department?.headEmployeeId ?? null);
  if (manager?.id === employeeId) {
    manager = null;
    if (department?.parentId) {
      const [parent, parentMembers] = await Promise.all([
        prisma.department.findUnique({ where: { id: department.parentId }, select: { headEmployeeId: true } }),
        membersOf(department.parentId),
      ]);
      const parentHead = headAmong(parentMembers, parent?.headEmployeeId ?? null);
      manager = parentHead && parentHead.id !== employeeId ? parentHead : null;
    }
  }

  const colleagues = members.filter((member) => member.id !== employeeId && member.id !== manager?.id);
  return {
    departmentId,
    manager: manager ? toPerson(manager, locale) : null,
    colleagues: colleagues.slice(0, SHOWN_COLLEAGUES).map((member) => toPerson(member, locale)),
    total: colleagues.length,
  };
}
