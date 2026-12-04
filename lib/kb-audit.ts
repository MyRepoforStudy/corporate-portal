// "База знаний": how a section's access reads in the audit log. Server only.

import { prisma } from "@/lib/prisma";
import type { KbAccessLevel } from "@/lib/kb";

/** "весь банк", "подразделение", "выбранные — отделы: Инфраструктура; сотрудники: Иванов И." */
export async function accessSummary(section: {
  access: KbAccessLevel;
  allowedDepartmentIds: string[];
  allowedUserIds: string[];
}): Promise<string> {
  if (section.access === "ALL") return "весь банк";
  if (section.access === "DEPARTMENT") return "подразделение";
  const [departments, users] = await Promise.all([
    section.allowedDepartmentIds.length > 0
      ? prisma.department.findMany({ where: { id: { in: section.allowedDepartmentIds } }, select: { name: true } })
      : Promise.resolve([]),
    section.allowedUserIds.length > 0
      ? prisma.user.findMany({ where: { id: { in: section.allowedUserIds } }, select: { displayName: true } })
      : Promise.resolve([]),
  ]);
  const parts = [
    departments.length > 0 ? `отделы: ${departments.map((department) => department.name).join(", ")}` : null,
    users.length > 0 ? `сотрудники: ${users.map((user) => user.displayName).join(", ")}` : null,
  ].filter(Boolean);
  return `выбранные — ${parts.join("; ")}`;
}
