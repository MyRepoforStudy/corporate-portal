import type { Department, Employee, Position, Vacancy } from "@prisma/client";

export type EmployeeWithPosition = Employee & { position: Position };
export type VacancyWithPosition = Vacancy & { position: Position };

export interface DepartmentNode {
  id: string;
  name: string;
  order: number;
  isPublished: boolean;
  headEmployeeId: string | null;
  /** Who oversees this block on the first page of the chart (buildLeaderRows); null = the head of the top department. */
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

export function findDepartmentNode(nodes: DepartmentNode[], id: string): DepartmentNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findDepartmentNode(node.children, id);
    if (found) return found;
  }
  return null;
}

/** All employees in this department and every department nested under it. */
export function collectEmployees(node: DepartmentNode): EmployeeWithPosition[] {
  return [...node.employees, ...node.children.flatMap(collectEmployees)];
}

export function countEmployees(node: DepartmentNode): number {
  return node.employees.length + node.children.reduce((sum, c) => sum + countEmployees(c), 0);
}

/** All vacancies in this department and every department nested under it. */
export function collectVacancies(node: DepartmentNode): VacancyWithPosition[] {
  return [...node.vacancies, ...node.children.flatMap(collectVacancies)];
}

export function countVacancies(node: DepartmentNode): number {
  return node.vacancies.length + node.children.reduce((sum, c) => sum + countVacancies(c), 0);
}

export interface LeaderRow {
  leader: EmployeeWithPosition;
  /** The blocks right under the top department that this leader oversees, in the chart's order. */
  blocks: DepartmentNode[];
}

export interface LeaderLayout {
  rows: LeaderRow[];
  /** Members of the top department (and curators) left without blocks: shown together after the rows. */
  others: EmployeeWithPosition[];
}

/**
 * The first page of the org chart as rows (docs/org-structure.md): a leader on the left, the blocks they oversee
 * on the right. The head of the top department («Правление») comes first, with every block nobody else oversees;
 * then each curator assigned in Admin -> Отделы, in the order of their first block. A block made only of people
 * who already have a card on the page (the department «Главный бухгалтер» holding just the chief accountant, who
 * has a row of their own) is not repeated. Null while no block has a curator: the page keeps its previous look.
 */
export function buildLeaderRows(root: DepartmentNode): LeaderLayout | null {
  const head = resolveHead(root);
  if (!head) return null;

  const blocks = root.children.filter((child) => child.isPublished);
  const people = new Map(collectEmployees(root).map((employee) => [employee.id, employee]));
  const curatorOf = (block: DepartmentNode): string | null =>
    block.curatorEmployeeId && people.has(block.curatorEmployeeId) ? block.curatorEmployeeId : null;
  if (!blocks.some((block) => curatorOf(block) !== null)) return null;

  // Everyone who gets a card on the page: the head, the rest of the top department and the curators.
  const onPage = new Set<string>([head.id, ...root.employees.map((employee) => employee.id)]);
  for (const block of blocks) {
    const curatorId = curatorOf(block);
    if (curatorId) onPage.add(curatorId);
  }
  const repeatsCards = (block: DepartmentNode): boolean => {
    const members = collectEmployees(block);
    return (
      members.length > 0 &&
      members.every((member) => onPage.has(member.id)) &&
      block.children.every((child) => !child.isPublished) &&
      countVacancies(block) === 0
    );
  };

  const rows = new Map<string, LeaderRow>([[head.id, { leader: head, blocks: [] }]]);
  for (const block of blocks) {
    const leaderId = curatorOf(block) ?? head.id;
    let row = rows.get(leaderId);
    if (!row) {
      row = { leader: people.get(leaderId)!, blocks: [] };
      rows.set(leaderId, row);
    }
    if (!repeatsCards(block)) row.blocks.push(block);
  }

  const shownRows = [...rows.values()].filter((row) => row.leader.id === head.id || row.blocks.length > 0);
  const shown = new Set(shownRows.map((row) => row.leader.id));
  const others: EmployeeWithPosition[] = [];
  for (const employee of [...root.employees, ...[...rows.values()].map((row) => row.leader)]) {
    if (shown.has(employee.id)) continue;
    shown.add(employee.id);
    others.push(employee);
  }

  return { rows: shownRows, others };
}

/** Nested-tree equivalent of getDepartmentPath - walks DepartmentNode[] (not the flat Department[] list) since the org chart only has the built tree available. */
export function findNodePath(
  nodes: DepartmentNode[],
  id: string,
  path: DepartmentNode[] = []
): DepartmentNode[] | null {
  for (const node of nodes) {
    const nextPath = [...path, node];
    if (node.id === id) return nextPath;
    const found = findNodePath(node.children, id, nextPath);
    if (found) return found;
  }
  return null;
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
