import { prisma } from "@/lib/prisma";
import { headAmong } from "@/lib/org-tree";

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
    select: { id: true, fullName: true, photoUrl: true, departmentId: true, position: { select: { title: true } } },
    orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
  });
}

type Member = Awaited<ReturnType<typeof membersOf>>[number];

const toPerson = (member: Member): TeamPerson => ({
  id: member.id,
  fullName: member.fullName,
  positionTitle: member.position.title,
  photoUrl: member.photoUrl,
  departmentId: member.departmentId,
});

/**
 * «Руководитель и команда» in the profile: the head of the employee's department, chosen as on the org chart
 * (resolveHead) - for the head themselves, the head of the department above; and the rest of the department.
 */
export async function getProfileTeam(employeeId: string, departmentId: string): Promise<ProfileTeam> {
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
    manager: manager ? toPerson(manager) : null,
    colleagues: colleagues.slice(0, SHOWN_COLLEAGUES).map(toPerson),
    total: colleagues.length,
  };
}

/** Whole years and months from the hire date to today in Almaty (dates are kept at 00:00 UTC). */
export function tenureSince(hireDate: Date, now: Date = new Date()): { years: number; months: number } {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" })
    .format(now)
    .split("-")
    .map(Number);
  let months = (year - hireDate.getUTCFullYear()) * 12 + (month - 1 - hireDate.getUTCMonth());
  if (day < hireDate.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}
