import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, requireAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";

// A space is removed only when it is empty: its sections (and so its pages and files) have to be deleted by its
// editors first, so the administrator never deletes what they cannot read.
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin();
    const space = await prisma.kbSpace.findUnique({
      where: { id: params.id },
      include: { department: { select: { name: true } }, _count: { select: { sections: true } } },
    });
    if (!space) throw new ApiError(404, "Пространство не найдено — обновите страницу");
    if (space._count.sections > 0) {
      throw new ApiError(
        409,
        `В пространстве «${space.department.name}» есть разделы. Удалить можно только пустое пространство: сначала редакторы удаляют разделы.`
      );
    }
    await prisma.kbSpace.delete({ where: { id: space.id } });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "KbSpace",
      entityId: space.id,
      summary: `База знаний: удалено пространство «${space.department.name}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
