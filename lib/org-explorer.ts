import type { Department, Employee, Position, Vacancy, Workplace } from "@prisma/client";
import { currentAbsence, type AbsenceKind } from "@/lib/absence";
import { headAmong } from "@/lib/org-tree";

// The data of the interactive org chart (docs/org-structure.md), apart from how it is drawn: the pages build it on
// the server from the database (buildOrgData) and pass it to the client, which asks createOrgModel() what each
// level of the chart shows. Plain objects only, so the payload goes over the wire as is.

/** A person on the chart: only what the cards and the side panel show. */
export interface OrgPerson {
  id: string;
  name: string;
  position: string;
  unitId: string;
  photoUrl: string | null;
  email: string | null;
  phone: string | null;
  /** Free text from the directory: a floor/wing or a branch. */
  location: string | null;
  /** The desk from the seating plan; the client words it ("3 этаж, 305, место 12"). */
  workplace: { building: string | null; floor: number; room: string; desk: string } | null;
  area: string | null;
  bio: string | null;
  /** ISO date. */
  hireDate: string | null;
  /** Away today (vacation, sick leave, maternity leave); `until` is an ISO date or null = until further notice. */
  absence: { type: AbsenceKind; until: string | null } | null;
}

export interface OrgVacancy {
  id: string;
  position: string;
  note: string | null;
}

export interface OrgUnit {
  id: string;
  name: string;
  /** Key of lib/department-icons.ts; null = picked from the name. */
  icon: string | null;
  parentId: string | null;
  /** Published sub-units, in the chart's order («Порядок», then the name). */
  childIds: string[];
  /** People of the unit itself (not of its sub-units), the most senior first. */
  memberIds: string[];
  /** Assigned in Admin -> Отделы, or else the most senior member; null for a unit without people. */
  headId: string | null;
  /** Blocks right under the top unit: who oversees the block (Admin -> Отделы); null = the head of the top unit. */
  curatorId: string | null;
  vacancies: OrgVacancy[];
  description: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  directions: string[];
}

export interface OrgData {
  rootId: string;
  units: Record<string, OrgUnit>;
  people: Record<string, OrgPerson>;
}

/** The wrapper above the top units when there is more than one of them (no single «Правление»). */
export const SYNTHETIC_ROOT_ID = "__root__";
const SYNTHETIC_ROOT_NAME = "BNK";

type DepartmentRow = Pick<
  Department,
  | "id"
  | "name"
  | "parentId"
  | "headEmployeeId"
  | "curatorEmployeeId"
  | "order"
  | "isPublished"
  | "icon"
  | "description"
  | "phone"
  | "email"
  | "location"
  | "directions"
>;
type EmployeeRow = Employee & { position: Position; workplace: Workplace | null };
type VacancyRow = Vacancy & { position: Position };

const text = (value: string | null | undefined): string | null => value?.trim() || null;

/**
 * The chart's data from the database rows. Employees must come sorted the way the heads are picked: Position.rank
 * descending, then the name. Hidden departments (no «Опубликован») are left out with everything under them, as
 * before; the top department is shown whatever its flag. Null when there are no departments at all.
 */
export function buildOrgData(
  departments: DepartmentRow[],
  employees: EmployeeRow[],
  vacancies: VacancyRow[],
  now: Date = new Date()
): OrgData | null {
  const byId = new Map(departments.map((department) => [department.id, department]));
  const childrenOf = new Map<string | null, DepartmentRow[]>();
  for (const department of departments) {
    const parentId = department.parentId && byId.has(department.parentId) ? department.parentId : null;
    const list = childrenOf.get(parentId) ?? [];
    list.push(department);
    childrenOf.set(parentId, list);
  }
  for (const list of childrenOf.values()) {
    list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }

  const roots = childrenOf.get(null) ?? [];
  if (roots.length === 0) return null;

  const units: Record<string, OrgUnit> = {};
  const emptyUnit = (id: string, name: string, parentId: string | null): OrgUnit => ({
    id,
    name,
    icon: null,
    parentId,
    childIds: [],
    memberIds: [],
    headId: null,
    curatorId: null,
    vacancies: [],
    description: null,
    phone: null,
    email: null,
    location: null,
    directions: [],
  });
  const add = (department: DepartmentRow, parentId: string | null) => {
    units[department.id] = {
      ...emptyUnit(department.id, department.name, parentId),
      icon: department.icon,
      description: text(department.description),
      phone: text(department.phone),
      email: text(department.email),
      location: text(department.location),
      directions: department.directions.map((line) => line.trim()).filter(Boolean),
    };
    for (const child of childrenOf.get(department.id) ?? []) {
      if (!child.isPublished) continue;
      units[department.id].childIds.push(child.id);
      add(child, department.id);
    }
  };

  let rootId: string;
  if (roots.length === 1) {
    rootId = roots[0].id;
    add(roots[0], null);
  } else {
    rootId = SYNTHETIC_ROOT_ID;
    units[rootId] = emptyUnit(rootId, SYNTHETIC_ROOT_NAME, null);
    for (const top of roots) {
      if (!top.isPublished) continue;
      units[rootId].childIds.push(top.id);
      add(top, rootId);
    }
  }

  const people: Record<string, OrgPerson> = {};
  for (const employee of employees) {
    const unit = units[employee.departmentId];
    if (!unit) continue;
    const absence = currentAbsence(employee, now);
    people[employee.id] = {
      id: employee.id,
      name: employee.fullName,
      position: employee.position.title,
      unitId: unit.id,
      photoUrl: text(employee.photoUrl),
      email: text(employee.email),
      phone: text(employee.phone),
      location: text(employee.location),
      workplace: employee.workplace
        ? {
            building: text(employee.workplace.building),
            floor: employee.workplace.floor,
            room: employee.workplace.room,
            desk: employee.workplace.deskNumber,
          }
        : null,
      area: text(employee.activityArea),
      bio: text(employee.bio),
      hireDate: employee.hireDate ? employee.hireDate.toISOString() : null,
      absence: absence ? { type: absence.type, until: absence.until ? absence.until.toISOString() : null } : null,
    };
    unit.memberIds.push(employee.id);
  }

  for (const department of departments) {
    const unit = units[department.id];
    if (!unit) continue;
    unit.headId = headAmong(unit.memberIds.map((id) => ({ id })), department.headEmployeeId)?.id ?? null;
    if (unit.parentId === rootId && department.curatorEmployeeId && people[department.curatorEmployeeId]) {
      unit.curatorId = department.curatorEmployeeId;
    }
  }

  for (const vacancy of vacancies) {
    units[vacancy.departmentId]?.vacancies.push({
      id: vacancy.id,
      position: vacancy.position.title,
      note: text(vacancy.note),
    });
  }

  return { rootId, units, people };
}

/* ---------- What the chart shows: levels and the facts the cards and the panel need ---------- */

/** A screen of the chart: the top (the chairman and the deputies), a leader with their blocks, or a unit. */
export type OrgLevel = { t: "root" } | { t: "leader"; id: string } | { t: "unit"; id: string };

/** "p:<person>" or "d:<unit>": what the side panel shows and what search finds. */
export type EntityKey = `p:${string}` | `d:${string}`;

export const levelKey = (level: OrgLevel): string => (level.t === "root" ? "root" : `${level.t}:${level.id}`);

export interface LevelContent {
  /** The card at the top: a person ("p:") or a unit ("d:", with its head on a card of their own below it). */
  focus: EntityKey;
  /** The cards of the row(s) below: leaders ("p:") or units ("d:"). */
  kids: EntityKey[];
  /** The box of people of the focus unit (the head is on their own card), and its open positions. */
  staff: string[];
  vacancies: OrgVacancy[];
  /** Where that box goes: between the focus and the row (a unit's people) or after the row (the rest of the top). */
  staffAfterKids: boolean;
}

export interface OrgModel {
  data: OrgData;
  root: OrgUnit;
  /** The head of the top unit («Председатель Правления»); null when the top unit has nobody in it. */
  chairId: string | null;
  unit(id: string): OrgUnit;
  person(id: string): OrgPerson;
  content(level: OrgLevel): LevelContent;
  /** Breadcrumbs: from the top down to this level, inclusive. */
  path(level: OrgLevel): OrgLevel[];
  /** The level that shows a person or a unit on a card. */
  targetLevel(key: EntityKey): OrgLevel;
  /** A leader of the top screen (or the chairman): has a level of their own with the blocks they oversee. */
  isLeader(personId: string): boolean;
  /** People in the unit and everything under it. */
  headcount(unitId: string): number;
  /** Open positions in the unit and everything under it. */
  vacancyCount(unitId: string): number;
  /** The same positions with the unit each one belongs to. */
  vacanciesUnder(unitId: string): { vacancy: OrgVacancy; unitId: string }[];
  /** Units under the unit, at any depth. */
  descendants(unitId: string): number;
  /** Units between the top and this one, top-down (neither included). */
  trail(unitId: string): string[];
  /** For a block (or anything inside it): who oversees it - its curator, or the chairman. */
  curatorOf(unitId: string): string | null;
  managerOf(personId: string): string | null;
  subordinates(personId: string): number;
  /** The units right under a person: the blocks of a leader, the sub-units of a head. */
  ledUnits(personId: string): string[];
  /** The units a person is the head of. */
  headedUnits(personId: string): string[];
}

export function createOrgModel(data: OrgData): OrgModel {
  const { units, people, rootId } = data;
  const root = units[rootId];
  const chairId = root.headId;

  const memo = <T>(fn: (id: string) => T) => {
    const cache = new Map<string, T>();
    return (id: string): T => {
      let value = cache.get(id);
      if (value === undefined) {
        value = fn(id);
        cache.set(id, value);
      }
      return value;
    };
  };

  const peopleUnder = memo((id: string): string[] => [
    ...units[id].memberIds,
    ...units[id].childIds.flatMap((child) => peopleUnder(child)),
  ]);
  const headcount = (id: string) => peopleUnder(id).length;
  const vacanciesUnder = memo((id: string): { vacancy: OrgVacancy; unitId: string }[] => [
    ...units[id].vacancies.map((vacancy) => ({ vacancy, unitId: id })),
    ...units[id].childIds.flatMap((child) => vacanciesUnder(child)),
  ]);
  const descendants = memo((id: string): number =>
    units[id].childIds.reduce((sum, child) => sum + 1 + descendants(child), 0)
  );
  const headedUnits = (() => {
    const byPerson = new Map<string, string[]>();
    for (const unit of Object.values(units)) {
      if (!unit.headId) continue;
      byPerson.set(unit.headId, [...(byPerson.get(unit.headId) ?? []), unit.id]);
    }
    return (personId: string) => byPerson.get(personId) ?? [];
  })();

  /** The block (a unit right under the top) a unit belongs to; null for the top itself. */
  const topBlock = (id: string): string | null => {
    let current = id;
    if (current === rootId) return null;
    while (units[current].parentId && units[current].parentId !== rootId) current = units[current].parentId!;
    return current;
  };
  const blockLeader = (blockId: string): string | null => units[blockId].curatorId ?? chairId;

  // The top screen (the rows of the previous design, docs/org-structure.md): once blocks have curators, the
  // chairman is at the top with the leaders below; each leader has a level with the blocks they oversee. A block
  // made only of people who already have a card on the top screen (the department «Главный бухгалтер» with just the
  // chief accountant, who is a leader) is not repeated. Without a chairman or without curators: the blocks themselves.
  const curated = chairId !== null && root.childIds.some((id) => units[id].curatorId !== null);
  const onTop = new Set<string>(chairId ? [chairId, ...root.memberIds] : []);
  for (const id of root.childIds) {
    const curatorId = units[id].curatorId;
    if (curatorId) onTop.add(curatorId);
  }
  const repeatsTop = (blockId: string) => {
    const members = peopleUnder(blockId);
    return (
      members.length > 0 &&
      members.every((id) => onTop.has(id)) &&
      units[blockId].childIds.length === 0 &&
      vacanciesUnder(blockId).length === 0
    );
  };
  const blocksByLeader = new Map<string, string[]>();
  if (curated && chairId) {
    blocksByLeader.set(chairId, []);
    for (const id of root.childIds) {
      const leaderId = blockLeader(id)!;
      const list = blocksByLeader.get(leaderId) ?? [];
      if (!repeatsTop(id)) list.push(id);
      blocksByLeader.set(leaderId, list);
    }
  }
  const leaders = [...blocksByLeader.entries()]
    .filter(([id, blocks]) => id !== chairId && blocks.length > 0)
    .map(([id]) => id);
  const leaderSet = new Set(leaders);
  const others: string[] = [];
  if (curated) {
    for (const id of [...root.memberIds, ...blocksByLeader.keys()]) {
      if (id === chairId || leaderSet.has(id) || others.includes(id)) continue;
      others.push(id);
    }
  }
  const isLeader = (personId: string) => (curated && personId === chairId) || leaderSet.has(personId);

  const unitLevel = (id: string): OrgLevel => (id === rootId ? { t: "root" } : { t: "unit", id });

  function content(level: OrgLevel): LevelContent {
    if (level.t === "leader") {
      return {
        focus: `p:${level.id}`,
        kids: (blocksByLeader.get(level.id) ?? []).map((id) => `d:${id}` as const),
        staff: [],
        vacancies: [],
        staffAfterKids: false,
      };
    }
    if (level.t === "unit" && level.id !== rootId) {
      const unit = units[level.id];
      return {
        focus: `d:${unit.id}`,
        kids: unit.childIds.map((id) => `d:${id}` as const),
        staff: unit.memberIds.filter((id) => id !== unit.headId),
        vacancies: unit.vacancies,
        staffAfterKids: false,
      };
    }
    if (!chairId) {
      return {
        focus: `d:${rootId}`,
        kids: root.childIds.map((id) => `d:${id}` as const),
        staff: root.memberIds,
        vacancies: root.vacancies,
        staffAfterKids: false,
      };
    }
    if (curated) {
      return {
        focus: `p:${chairId}`,
        kids: leaders.map((id) => `p:${id}` as const),
        staff: others,
        vacancies: root.vacancies,
        staffAfterKids: true,
      };
    }
    return {
      focus: `p:${chairId}`,
      kids: root.childIds.map((id) => `d:${id}` as const),
      staff: root.memberIds.filter((id) => id !== chairId),
      vacancies: root.vacancies,
      staffAfterKids: false,
    };
  }

  function trail(id: string): string[] {
    const out: string[] = [];
    let current = units[id].parentId;
    while (current && current !== rootId) {
      out.unshift(current);
      current = units[current].parentId;
    }
    return out;
  }

  function path(level: OrgLevel): OrgLevel[] {
    if (level.t === "root") return [level];
    if (level.t === "leader") return [{ t: "root" }, level];
    if (level.id === rootId) return [{ t: "root" }];
    const chain: OrgLevel[] = [...trail(level.id), level.id].map((id) => ({ t: "unit", id }));
    const block = topBlock(level.id);
    const leaderId = block ? blockLeader(block) : null;
    const viaLeader = leaderId && isLeader(leaderId) ? [{ t: "leader", id: leaderId } as OrgLevel] : [];
    return [{ t: "root" }, ...viaLeader, ...chain];
  }

  function targetLevel(key: EntityKey): OrgLevel {
    const id = key.slice(2);
    if (key.startsWith("d:")) return unitLevel(id);
    if (id === chairId || leaderSet.has(id) || others.includes(id)) return { t: "root" };
    return unitLevel(people[id].unitId);
  }

  function curatorOf(id: string): string | null {
    const block = topBlock(id);
    return block ? blockLeader(block) : null;
  }

  function managerOf(personId: string): string | null {
    if (personId === chairId) return null;
    const unit = units[people[personId].unitId];
    if (unit.id === rootId) return chairId;
    if (unit.headId && unit.headId !== personId) return unit.headId;
    let current = unit.parentId;
    while (current && current !== rootId) {
      const headId = units[current].headId;
      if (headId && headId !== personId) return headId;
      current = units[current].parentId;
    }
    const curatorId = curatorOf(unit.id);
    if (curatorId && curatorId !== personId) return curatorId;
    return chairId && chairId !== personId ? chairId : null;
  }

  function ledUnits(personId: string): string[] {
    if (isLeader(personId)) return blocksByLeader.get(personId) ?? [];
    return headedUnits(personId).flatMap((id) => (id === rootId ? [] : units[id].childIds));
  }

  function subordinates(personId: string): number {
    if (personId === chairId) return Object.keys(people).length - 1;
    // Everyone in the blocks the person oversees (repeated ones too) and in the units they head.
    const under = new Set<string>();
    const blocks = root.childIds.filter((id) => units[id].curatorId === personId);
    for (const id of [...blocks, ...headedUnits(personId)]) peopleUnder(id).forEach((p) => under.add(p));
    under.delete(personId);
    return under.size;
  }

  return {
    data,
    root,
    chairId,
    unit: (id) => units[id],
    person: (id) => people[id],
    content,
    path,
    targetLevel,
    isLeader,
    headcount,
    vacancyCount: (id) => vacanciesUnder(id).length,
    vacanciesUnder,
    descendants,
    trail,
    curatorOf,
    managerOf,
    subordinates,
    ledUnits,
    headedUnits,
  };
}

/** "Фамилия И. О." from "Фамилия Имя Отчество"; a one-word name stays as it is. */
export function shortName(name: string): string {
  const [last, first, middle] = name.trim().split(/\s+/);
  if (!first) return last ?? "";
  return `${last} ${first[0]}.${middle ? ` ${middle[0]}.` : ""}`;
}

/** Two letters for a card without a photo: the surname and the first name. */
export function initials(name: string): string {
  const [last, first] = name.trim().split(/\s+/);
  return ((last?.[0] ?? "") + (first?.[0] ?? "")).toUpperCase();
}
