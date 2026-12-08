import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, requireAdmin, handleApiError } from "@/lib/rbac";
import { kbSpaceCreateSchema } from "@/lib/validations/kb";
import { departmentPath, employeeNames, loadKbContext } from "@/lib/kb-db";
import { spaceManagerIds } from "@/lib/kb-access";
import { logAudit } from "@/lib/audit";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

// Admin -> База знаний: every space with its managers, editors and how much is in it - but not what is in it: the
// administrator manages spaces, the departments write and read them (lib/kb-access.ts).
export async function GET() {
  try {
    const session = await requireAdmin();
    // Department names in the admin's language.
    const ctx = await loadKbContext(session, getLocale());
    const spaces = await prisma.kbSpace.findMany({
      include: {
        editors: { select: { userId: true, user: { select: { displayName: true } } }, orderBy: { createdAt: "asc" } },
        sections: { select: { _count: { select: { pages: true } } } },
      },
    });
    const managerIds = [...new Set(spaces.flatMap((space) => spaceManagerIds(ctx.depts, space.departmentId)))];
    const managers = await employeeNames(managerIds);
    const withSpace = new Set(spaces.map((space) => space.departmentId));

    const rows = spaces
      .map((space) => ({
        id: space.id,
        departmentId: space.departmentId,
        path: departmentPath(ctx.depts, space.departmentId),
        description: space.description,
        managers: spaceManagerIds(ctx.depts, space.departmentId).map((id) => managers.get(id) ?? "—"),
        editors: space.editors.map((editor) => ({ userId: editor.userId, name: editor.user.displayName })),
        sections: space.sections.length,
        pages: space.sections.reduce((sum, section) => sum + section._count.pages, 0),
      }))
      .sort((a, b) => a.path.join(" / ").localeCompare(b.path.join(" / ")));

    const departments = [...ctx.depts.values()]
      .map((department) => ({
        id: department.id,
        path: departmentPath(ctx.depts, department.id),
        hasSpace: withSpace.has(department.id),
      }))
      .sort((a, b) => a.path.join(" / ").localeCompare(b.path.join(" / ")));

    return NextResponse.json({ spaces: rows, departments });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const data = kbSpaceCreateSchema.parse(await request.json().catch(() => null));
    const department = await prisma.department.findUnique({ where: { id: data.departmentId }, select: { name: true } });
    if (!department) throw new ApiError(400, "Подразделение не найдено — обновите страницу");
    const exists = await prisma.kbSpace.findUnique({ where: { departmentId: data.departmentId }, select: { id: true } });
    if (exists) throw new ApiError(409, `У подразделения «${department.name}» уже есть пространство`);

    const space = await prisma.kbSpace.create({ data });
    await logAudit({
      actorId: session.user.id,
      action: "CREATE",
      entityType: "KbSpace",
      entityId: space.id,
      summary: `База знаний: создано пространство «${department.name}»`,
    });
    return NextResponse.json(space, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
