import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError } from "@/lib/rbac";
import { kbSectionSchema } from "@/lib/validations/kb";
import { requireSectionEditor } from "@/lib/kb-db";
import { accessSummary } from "@/lib/kb-audit";
import { logAudit } from "@/lib/audit";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space } = await requireSectionEditor(params.id);
    const data = kbSectionSchema.parse(await request.json().catch(() => null));
    const before = await prisma.kbSection.findUniqueOrThrow({ where: { id: params.id } });
    const section = await prisma.kbSection.update({ where: { id: params.id }, data });

    const accessChanged =
      before.access !== section.access ||
      before.allowedDepartmentIds.join() !== section.allowedDepartmentIds.join() ||
      before.allowedUserIds.join() !== section.allowedUserIds.join();
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "UPDATE",
      entityType: "KbSection",
      entityId: section.id,
      summary: accessChanged
        ? `База знаний «${space.department.name}»: раздел «${section.title}» — доступ изменён: было «${await accessSummary(before)}», стало «${await accessSummary(section)}»`
        : `База знаний «${space.department.name}»: изменён раздел «${section.title}»`,
    });
    return NextResponse.json(section);
  } catch (error) {
    return handleApiError(error);
  }
}

// Only an empty section: its pages have to be deleted or moved first, so one wrong click does not take them all away.
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space } = await requireSectionEditor(params.id);
    const section = await prisma.kbSection.findUniqueOrThrow({
      where: { id: params.id },
      include: { _count: { select: { pages: true } } },
    });
    if (section._count.pages > 0) {
      throw new ApiError(409, `В разделе «${section.title}» есть страницы: сначала удалите их или перенесите в другой раздел`);
    }
    await prisma.kbSection.delete({ where: { id: section.id } });
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "DELETE",
      entityType: "KbSection",
      entityId: section.id,
      summary: `База знаний «${space.department.name}»: удалён раздел «${section.title}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
