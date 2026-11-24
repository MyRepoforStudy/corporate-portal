import type { Employee, Position } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type Person = Employee & { position: Position };

export interface DepartmentLevel {
  /** The head assigned in the admin, if they still belong to the department. */
  explicitHead: Person | null;
  /** The most senior employee of the department (rank, then name) - used when no head is assigned. */
  topEmployee: Person | null;
}

/**
 * "Ваш руководитель" on the Compass page: the same person the org chart shows as the head of the employee's
 * department (the assigned head, else the most senior employee). If that is the employee themself - or, with no
 * head assigned, a colleague of the same rank (a peer, not a manager) - the head of the department above.
 * Pure: `levels` go from the employee's own department up to the top.
 */
export function pickManager(viewer: { id: string; position: { rank: number } }, levels: DepartmentLevel[]): Person | null {
  for (let index = 0; index < levels.length; index++) {
    const level = levels[index];
    if (level.explicitHead) {
      if (level.explicitHead.id !== viewer.id) return level.explicitHead;
      continue; // the employee heads this department: look above
    }
    const top = level.topEmployee;
    if (!top || top.id === viewer.id) continue;
    if (index === 0 && top.position.rank <= viewer.position.rank) continue; // a peer in the same department
    return top;
  }
  return null;
}

/** Walks up the department tree from the employee's department until a manager is found. */
export async function findManager(viewer: Person): Promise<Person | null> {
  const levels: DepartmentLevel[] = [];
  let departmentId: string | null = viewer.departmentId;
  for (let depth = 0; departmentId && depth < 15; depth++) {
    const department: {
      id: string;
      parentId: string | null;
      headEmployee: Person | null;
    } | null = await prisma.department.findUnique({
      where: { id: departmentId },
      select: { id: true, parentId: true, headEmployee: { include: { position: true } } },
    });
    if (!department) break;
    const explicitHead =
      department.headEmployee && department.headEmployee.departmentId === department.id ? department.headEmployee : null;
    const topEmployee = explicitHead
      ? null
      : await prisma.employee.findFirst({
          where: { departmentId: department.id },
          include: { position: true },
          orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
        });
    levels.push({ explicitHead, topEmployee });
    const manager = pickManager(viewer, levels);
    if (manager) return manager;
    departmentId = department.parentId;
  }
  return null;
}
