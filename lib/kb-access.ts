// "База знаний": who may read and who may write. Pure functions over plain data (no database here), so every rule
// lives in one place and is checked by tests; lib/kb-db.ts loads the data and calls them.
//
// - Managers of a space: the heads of its department and of every department above it (Department.headEmployeeId,
//   set in Admin -> Отделы). Only an explicitly assigned head counts - never the "most senior employee" guess the
//   org chart falls back to.
// - Editors: the people a manager (or the administrator) named. Managers and editors see and change everything in
//   the space, drafts included.
// - Everyone else reads a section by its access level: ALL - anyone; DEPARTMENT - people of the space's department
//   or of any department under it; SELECTED - the listed people and the people of the listed departments (with the
//   departments under them). Drafts only for managers and editors.
// - The administrator creates and removes spaces and names editors, but reads only what any employee could: a closed
//   section opens to the administrator only after they make themselves an editor (which goes to the audit log).

import type { KbAccessLevel } from "@/lib/kb";

export interface KbDept {
  id: string;
  parentId: string | null;
  headEmployeeId: string | null;
}

export interface KbViewer {
  userId: string;
  employeeId: string | null;
  isAdmin: boolean;
  /** The viewer's own department and every department above it; empty for an account without an employee record. */
  chain: Set<string>;
}

export interface KbRights {
  /** Head of the space's department or of a department above it. */
  isManager: boolean;
  /** Named as an editor of the space. */
  isEditor: boolean;
  /** Write anything in the space; see every section and draft. */
  canEdit: boolean;
  /** Name and remove editors. */
  canManageEditors: boolean;
}

export interface KbSectionAccess {
  access: KbAccessLevel;
  allowedDepartmentIds: string[];
  allowedUserIds: string[];
}

/** `departmentId` and the departments above it, nearest first. Stops at a loop in broken data instead of hanging. */
export function departmentChain(depts: Map<string, KbDept>, departmentId: string | null): string[] {
  const chain: string[] = [];
  const seen = new Set<string>();
  let current = departmentId ? depts.get(departmentId) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push(current.id);
    current = current.parentId ? depts.get(current.parentId) : undefined;
  }
  return chain;
}

export function makeViewer(
  depts: Map<string, KbDept>,
  user: { id: string; role: string; employeeId: string | null; departmentId: string | null }
): KbViewer {
  return {
    userId: user.id,
    employeeId: user.employeeId,
    isAdmin: user.role === "ADMIN",
    chain: new Set(departmentChain(depts, user.departmentId)),
  };
}

/** The employee ids of the space's managers: explicit heads of its department and of the departments above it. */
export function spaceManagerIds(depts: Map<string, KbDept>, spaceDepartmentId: string): string[] {
  const ids: string[] = [];
  for (const id of departmentChain(depts, spaceDepartmentId)) {
    const head = depts.get(id)?.headEmployeeId;
    if (head && !ids.includes(head)) ids.push(head);
  }
  return ids;
}

export function spaceRights(
  viewer: KbViewer,
  depts: Map<string, KbDept>,
  space: { departmentId: string; editorUserIds: string[] }
): KbRights {
  const isManager = viewer.employeeId !== null && spaceManagerIds(depts, space.departmentId).includes(viewer.employeeId);
  const isEditor = space.editorUserIds.includes(viewer.userId);
  return {
    isManager,
    isEditor,
    canEdit: isManager || isEditor,
    canManageEditors: isManager || viewer.isAdmin,
  };
}

export function canReadSection(
  viewer: KbViewer,
  section: KbSectionAccess,
  spaceDepartmentId: string,
  rights: KbRights
): boolean {
  if (rights.canEdit) return true;
  switch (section.access) {
    case "ALL":
      return true;
    case "DEPARTMENT":
      return viewer.chain.has(spaceDepartmentId);
    case "SELECTED":
      return (
        section.allowedUserIds.includes(viewer.userId) ||
        section.allowedDepartmentIds.some((departmentId) => viewer.chain.has(departmentId))
      );
    default:
      return false;
  }
}

export function canReadPage(
  viewer: KbViewer,
  page: { isPublished: boolean },
  section: KbSectionAccess,
  spaceDepartmentId: string,
  rights: KbRights
): boolean {
  return canReadSection(viewer, section, spaceDepartmentId, rights) && (page.isPublished || rights.canEdit);
}
