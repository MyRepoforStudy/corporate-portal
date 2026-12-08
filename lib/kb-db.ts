// "База знаний": reading from the database with the rules of lib/kb-access.ts applied. Server only.

import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { ApiError, requireSession } from "@/lib/rbac";
import type { KbAccessLevel } from "@/lib/kb";
import type { Locale } from "@/lib/i18n";
import { pickText, readTranslations, type Translations } from "@/lib/i18n/content";
import { localizeDepartment } from "@/lib/i18n/department";
import {
  canReadPage,
  canReadSection,
  departmentChain,
  makeViewer,
  spaceManagerIds,
  spaceRights,
  type KbDept,
  type KbRights,
  type KbViewer,
} from "@/lib/kb-access";

export interface KbDeptInfo extends KbDept {
  name: string;
  order: number;
  icon: string | null;
}

export interface KbContext {
  session: Session;
  viewer: KbViewer;
  /** Department names in the reader's language (the icon is resolved from the Russian name first). */
  depts: Map<string, KbDeptInfo>;
  /** The reader's language: names, titles and texts are given in it where they are translated. */
  locale: Locale;
}

/** Who is reading and the department tree. The role is read from the database, not trusted off the session. */
export async function loadKbContext(session: Session, locale: Locale = "ru"): Promise<KbContext> {
  const [user, departments] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, employeeId: true, employee: { select: { departmentId: true } } },
    }),
    prisma.department.findMany({
      select: { id: true, parentId: true, headEmployeeId: true, name: true, order: true, icon: true, translations: true },
    }),
  ]);
  if (!user) throw new ApiError(401, "Unauthorized");
  const depts = new Map<string, KbDeptInfo>(
    departments.map((row) => {
      const department = localizeDepartment(row, locale);
      return [
        department.id,
        {
          id: department.id,
          parentId: department.parentId,
          headEmployeeId: department.headEmployeeId,
          name: department.name,
          order: department.order,
          icon: department.icon,
        },
      ];
    })
  );
  const viewer = makeViewer(depts, {
    id: user.id,
    role: user.role,
    employeeId: user.employeeId,
    departmentId: user.employee?.departmentId ?? null,
  });
  return { session, viewer, depts, locale };
}

export async function requireKbContext(locale: Locale = "ru"): Promise<KbContext> {
  return loadKbContext(await requireSession(), locale);
}

/** Names from the top department down to this one: ["Правление", "Департамент IT", "Отдел поддержки"]. */
export function departmentPath(depts: Map<string, KbDeptInfo>, departmentId: string): string[] {
  return departmentChain(depts, departmentId)
    .reverse()
    .map((id) => depts.get(id)?.name ?? "");
}

/** Sorts like the org chart: by the order and name of every department on the way down from the top. */
function treeSortKey(depts: Map<string, KbDeptInfo>, departmentId: string): string {
  return departmentChain(depts, departmentId)
    .reverse()
    .map((id) => {
      const dept = depts.get(id);
      return `${String(dept?.order ?? 0).padStart(5, "0")}:${dept?.name ?? ""}`;
    })
    .join("/");
}

export interface KbPageItem {
  id: string;
  title: string;
  isPublished: boolean;
  order: number;
  updatedAt: Date;
}

export interface KbSectionView {
  id: string;
  /** In the reader's language. */
  title: string;
  description: string | null;
  /** The Russian texts and their translations as stored: only for the space's editors and managers (the edit form). */
  source: { title: string; description: string | null; translations: Translations } | null;
  order: number;
  access: KbAccessLevel;
  /** Only for the space's editors and managers (the edit form); empty for readers. */
  allowedDepartmentIds: string[];
  allowedUserIds: string[];
  pages: KbPageItem[];
}

export interface KbSpaceView {
  id: string;
  departmentId: string;
  /** In the reader's language. */
  name: string;
  icon: string | null;
  description: string | null;
  /** The Russian description and its translations as stored: only for the space's editors and managers. */
  source: { description: string | null; translations: Translations } | null;
  /** The nearest space above this one in the org chart, for the tree on the left. */
  parentSpaceId: string | null;
  depth: number;
  rights: KbRights;
  /** The viewer works in this department or in one under it. */
  isOwn: boolean;
  managerEmployeeIds: string[];
  editors: { userId: string; name: string }[];
  /** The sections the viewer may read, with the pages the viewer may read (drafts only for editors). */
  sections: KbSectionView[];
  visiblePages: number;
}

/** Every space with what this viewer may see in it, in the order of the org chart. */
export async function loadSpaces(ctx: KbContext, options: { withPages?: boolean } = {}): Promise<KbSpaceView[]> {
  const withPages = options.withPages ?? true;
  const spaces = await prisma.kbSpace.findMany({
    include: {
      department: { select: { name: true, icon: true } },
      editors: { select: { userId: true, user: { select: { displayName: true } } }, orderBy: { createdAt: "asc" } },
      sections: {
        orderBy: [{ order: "asc" }, { title: "asc" }],
        include: withPages
          ? {
              pages: {
                orderBy: [{ order: "asc" }, { title: "asc" }],
                select: { id: true, title: true, isPublished: true, order: true, updatedAt: true, translations: true },
              },
            }
          : undefined,
      },
    },
  });

  const spaceByDepartment = new Map(spaces.map((space) => [space.departmentId, space.id]));
  const sorted = [...spaces].sort((a, b) =>
    treeSortKey(ctx.depts, a.departmentId).localeCompare(treeSortKey(ctx.depts, b.departmentId))
  );

  return sorted.map((space) => {
    const rights = spaceRights(ctx.viewer, ctx.depts, {
      departmentId: space.departmentId,
      editorUserIds: space.editors.map((editor) => editor.userId),
    });
    const above = departmentChain(ctx.depts, space.departmentId).slice(1);
    const parentSpaceId = above.map((id) => spaceByDepartment.get(id)).find(Boolean) ?? null;
    const depth = above.filter((id) => spaceByDepartment.has(id)).length;

    const sections: KbSectionView[] = [];
    for (const section of space.sections) {
      const access = { access: section.access, allowedDepartmentIds: section.allowedDepartmentIds, allowedUserIds: section.allowedUserIds };
      if (!canReadSection(ctx.viewer, access, space.departmentId, rights)) continue;
      const pages = "pages" in section ? (section.pages as (KbPageItem & { translations: unknown })[]) : [];
      sections.push({
        id: section.id,
        title: pickText(section.translations, "title", section.title, ctx.locale),
        description: pickText(section.translations, "description", section.description, ctx.locale),
        source: rights.canEdit
          ? { title: section.title, description: section.description, translations: readTranslations(section.translations) }
          : null,
        order: section.order,
        access: section.access,
        allowedDepartmentIds: rights.canEdit ? section.allowedDepartmentIds : [],
        allowedUserIds: rights.canEdit ? section.allowedUserIds : [],
        pages: pages
          .filter((page) => page.isPublished || rights.canEdit)
          .map((page) => ({
            id: page.id,
            title: pickText(page.translations, "title", page.title, ctx.locale),
            isPublished: page.isPublished,
            order: page.order,
            updatedAt: page.updatedAt,
          })),
      });
    }

    const dept = ctx.depts.get(space.departmentId);
    return {
      id: space.id,
      departmentId: space.departmentId,
      name: dept?.name ?? space.department.name,
      icon: dept ? dept.icon : space.department.icon,
      description: pickText(space.translations, "description", space.description, ctx.locale),
      source: rights.canEdit
        ? { description: space.description, translations: readTranslations(space.translations) }
        : null,
      parentSpaceId,
      depth,
      rights,
      isOwn: ctx.viewer.chain.has(space.departmentId),
      managerEmployeeIds: spaceManagerIds(ctx.depts, space.departmentId),
      editors: space.editors.map((editor) => ({ userId: editor.userId, name: editor.user.displayName })),
      sections,
      visiblePages: sections.reduce((sum, section) => sum + section.pages.filter((page) => page.isPublished).length, 0),
    };
  });
}

/** Full names of employees by id (the managers of spaces). */
export async function employeeNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const employees = await prisma.employee.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true } });
  return new Map(employees.map((employee) => [employee.id, employee.fullName]));
}

/** Display names of users by id (the people a SELECTED section is open to). */
export async function userNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true } });
  return new Map(users.map((user) => [user.id, user.displayName]));
}

/** A page with everything its screen needs, or null when it does not exist or this viewer may not read it. */
export async function loadPage(ctx: KbContext, pageId: string) {
  const page = await prisma.kbPage.findUnique({
    where: { id: pageId },
    include: {
      updatedBy: { select: { displayName: true } },
      files: { orderBy: { createdAt: "asc" } },
      section: {
        include: {
          space: {
            include: {
              department: { select: { name: true } },
              editors: { select: { userId: true } },
            },
          },
        },
      },
    },
  });
  if (!page) return null;
  const space = page.section.space;
  const rights = spaceRights(ctx.viewer, ctx.depts, {
    departmentId: space.departmentId,
    editorUserIds: space.editors.map((editor) => editor.userId),
  });
  if (!canReadPage(ctx.viewer, page, page.section, space.departmentId, rights)) return null;
  return { page, section: page.section, space, rights };
}

// --- Checks for the API: who may change what ---

async function spaceWithRights(ctx: KbContext, spaceId: string) {
  const space = await prisma.kbSpace.findUnique({
    where: { id: spaceId },
    include: { department: { select: { name: true } }, editors: { select: { userId: true } } },
  });
  if (!space) throw new ApiError(404, "Пространство не найдено");
  const rights = spaceRights(ctx.viewer, ctx.depts, {
    departmentId: space.departmentId,
    editorUserIds: space.editors.map((editor) => editor.userId),
  });
  return { space, rights };
}

/** The signed-in user must be an editor or manager of the space. */
export async function requireSpaceEditor(spaceId: string) {
  const ctx = await requireKbContext();
  const { space, rights } = await spaceWithRights(ctx, spaceId);
  if (!rights.canEdit) throw new ApiError(403, "Изменять это пространство могут только его редакторы и руководители");
  return { ctx, space, rights };
}

/** Managers of the space and the administrator name its editors. */
export async function requireEditorManager(spaceId: string) {
  const ctx = await requireKbContext();
  const { space, rights } = await spaceWithRights(ctx, spaceId);
  if (!rights.canManageEditors) {
    throw new ApiError(403, "Редакторов назначают руководитель подразделения и администратор портала");
  }
  return { ctx, space, rights };
}

export async function requireSectionEditor(sectionId: string) {
  const section = await prisma.kbSection.findUnique({ where: { id: sectionId }, select: { id: true, spaceId: true } });
  if (!section) throw new ApiError(404, "Раздел не найден");
  return { ...(await requireSpaceEditor(section.spaceId)), sectionId };
}

export async function requirePageEditor(pageId: string) {
  const page = await prisma.kbPage.findUnique({
    where: { id: pageId },
    select: {
      id: true,
      title: true,
      content: true,
      translations: true,
      isPublished: true,
      sectionId: true,
      section: { select: { spaceId: true } },
    },
  });
  if (!page) throw new ApiError(404, "Страница не найдена");
  return { ...(await requireSpaceEditor(page.section.spaceId)), page };
}

/** Pages this viewer may read whose title or text contains `q` (the search in the header). */
export async function searchKbPages(ctx: KbContext, q: string, take = 5) {
  const spaces = await loadSpaces(ctx, { withPages: false });
  const readable = spaces.flatMap((space) =>
    space.sections.map((section) => ({ sectionId: section.id, canEdit: space.rights.canEdit }))
  );
  if (readable.length === 0) return [];
  const editable = readable.filter((item) => item.canEdit).map((item) => item.sectionId);
  const pages = await prisma.kbPage.findMany({
    where: {
      sectionId: { in: readable.map((item) => item.sectionId) },
      OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }],
      AND: [{ OR: [{ isPublished: true }, { sectionId: { in: editable } }] }],
    },
    select: {
      id: true,
      title: true,
      translations: true,
      section: { select: { space: { select: { departmentId: true, department: { select: { name: true } } } } } },
    },
    orderBy: { updatedAt: "desc" },
    take,
  });
  return pages.map((page) => ({
    id: page.id,
    title: pickText(page.translations, "title", page.title, ctx.locale),
    spaceName: ctx.depts.get(page.section.space.departmentId)?.name ?? page.section.space.department.name,
  }));
}
