import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { trainingSectionSchema } from "@/lib/validations/training";
import { logAudit } from "@/lib/audit";
import { materialsCountRu } from "@/lib/training";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const data = trainingSectionSchema.parse(await request.json().catch(() => null));
    const section = await prisma.trainingSection.update({ where: { id: params.id }, data });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "TrainingSection",
      entityId: section.id,
      summary: `Обучение: изменён раздел «${section.title}»`,
    });
    return NextResponse.json(section);
  } catch (error) {
    return handleApiError(error);
  }
}

// Only an empty section can be deleted: its materials are deleted or moved to another section first.
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const materials = await prisma.trainingMaterial.count({ where: { sectionId: params.id } });
    if (materials > 0) {
      throw new ApiError(
        409,
        `Раздел не пуст (${materialsCountRu(materials)}): сначала удалите материалы или перенесите в другой раздел`
      );
    }
    const section = await prisma.trainingSection.delete({ where: { id: params.id } });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "TrainingSection",
      entityId: section.id,
      summary: `Обучение: удалён раздел «${section.title}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
