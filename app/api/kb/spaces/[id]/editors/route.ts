import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError } from "@/lib/rbac";
import { kbEditorsSchema } from "@/lib/validations/kb";
import { requireEditorManager, userNames } from "@/lib/kb-db";
import { logAudit } from "@/lib/audit";

// The full list of a space's editors (it replaces the old one). Managers of the space and the administrator set it;
// every change goes to the audit log with the names - an administrator who makes themselves an editor shows up there.
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space } = await requireEditorManager(params.id);
    const { userIds } = kbEditorsSchema.parse(await request.json().catch(() => null));

    const found = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } });
    if (found.length !== userIds.length) throw new ApiError(400, "Кого-то из сотрудников уже нет в портале — обновите страницу");

    const before = space.editors.map((editor) => editor.userId);
    const added = userIds.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !userIds.includes(id));
    if (added.length === 0 && removed.length === 0) return NextResponse.json({ userIds });

    await prisma.$transaction([
      prisma.kbEditor.deleteMany({ where: { spaceId: space.id, userId: { in: removed } } }),
      prisma.kbEditor.createMany({ data: added.map((userId) => ({ spaceId: space.id, userId })) }),
    ]);

    const names = await userNames([...added, ...removed]);
    const part = (label: string, list: string[]) =>
      list.length > 0 ? `${label}: ${list.map((id) => names.get(id) ?? id).join(", ")}` : null;
    const self = added.includes(ctx.viewer.userId) ? " (назначил себя)" : "";
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "UPDATE",
      entityType: "KbSpace",
      entityId: space.id,
      summary: `База знаний «${space.department.name}»: редакторы — ${[part("добавлены", added), part("убраны", removed)]
        .filter(Boolean)
        .join("; ")}${self}`,
    });
    return NextResponse.json({ userIds });
  } catch (error) {
    return handleApiError(error);
  }
}
