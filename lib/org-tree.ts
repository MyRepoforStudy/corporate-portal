import type { Department, Employee, Position, Vacancy } from "@prisma/client";

export type EmployeeWithPosition = Employee & { position: Position };
export type VacancyWithPosition = Vacancy & { position: Position };

export interface DepartmentNode {
  id: string;
  name: string;
  order: number;
  isPublished: boolean;
  headEmployeeId: string | null;
  /** Who oversees this block on the first screen of the chart (lib/org-explorer.ts); null = the head of the top department. */
  curatorEmployeeId: string | null;
  /** Key of lib/department-icons.ts chosen by the admin; null = from the name. */
  icon: string | null;
  employees: EmployeeWithPosition[];
  vacancies: VacancyWithPosition[];
  children: DepartmentNode[];
}

function byOrderThenName(a: DepartmentNode, b: DepartmentNode): number {
  return a.order - b.order || a.name.localeCompare(b.name);
}

export function buildDepartmentTree(
  departments: Department[],
  employees: EmployeeWithPosition[],
  vacancies: VacancyWithPosition[] = []
): DepartmentNode[] {
  const nodeById = new Map<string, DepartmentNode>();

  for (const dept of departments) {
    nodeById.set(dept.id, {
      id: dept.id,
      name: dept.name,
      order: dept.order,
      isPublished: dept.isPublished,
      headEmployeeId: dept.headEmployeeId,
      curatorEmployeeId: dept.curatorEmployeeId,
      icon: dept.icon,
      employees: [],
      vacancies: [],
      children: [],
    });
  }

  for (const employee of employees) {
    nodeById.get(employee.departmentId)?.employees.push(employee);
  }

  for (const vacancy of vacancies) {
    nodeById.get(vacancy.departmentId)?.vacancies.push(vacancy);
  }

  const roots: DepartmentNode[] = [];
  for (const dept of departments) {
    const node = nodeById.get(dept.id)!;
    if (dept.parentId && nodeById.has(dept.parentId)) {
      nodeById.get(dept.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  for (const node of nodeById.values()) {
    node.children.sort(byOrderThenName);
  }
  roots.sort(byOrderThenName);

  return roots;
}

/**
 * The department's assigned head, or - if none was explicitly set (or the
 * assigned employee no longer belongs to this department) - the
 * highest-ranked employee in the department (employees are pre-sorted by
 * Position.rank desc, name asc by the caller's query).
 */
export function resolveHead(node: DepartmentNode): EmployeeWithPosition | null {
  return headAmong(node.employees, node.headEmployeeId);
}

/** resolveHead for a plain list of members sorted the same way (the most senior first). */
export function headAmong<T extends { id: string }>(members: T[], headEmployeeId: string | null): T | null {
  if (headEmployeeId) {
    const explicit = members.find((member) => member.id === headEmployeeId);
    if (explicit) return explicit;
  }
  return members[0] ?? null;
}

/** Path from the root department down to `departmentId`, inclusive. */
export function getDepartmentPath(departments: Department[], departmentId: string): Department[] {
  const byId = new Map(departments.map((d) => [d.id, d]));
  const path: Department[] = [];

  let current = byId.get(departmentId);
  while (current) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return path;
}
