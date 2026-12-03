import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { trainingMaterialSchema } from "@/lib/validations/training";
import { removeTrainingFileIfUnused, requireTrainingSection } from "@/lib/training-db";
import { logAudit } from "@/lib/audit";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const data = trainingMaterialSchema.parse(await request.json().catch(() => null));
    const before = await prisma.trainingMaterial.findUnique({ where: { id: params.id }, select: { fileUrl: true } });
    if (!before) throw new ApiError(404, "Материал не найден — обновите страницу");
    await requireTrainingSection(data.sectionId);
    const material = await prisma.trainingMaterial.update({ where: { id: params.id }, data });
    // The file was replaced or removed: the old one goes from the disk.
    if (before.fileUrl !== material.fileUrl) await removeTrainingFileIfUnused(before.fileUrl);
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "TrainingMaterial",
      entityId: material.id,
      summary: `Обучение: изменён материал «${material.title}»${material.isPublished ? "" : " (черновик)"}`,
    });
    return NextResponse.json(material);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const material = await prisma.trainingMaterial.delete({ where: { id: params.id } });
    await removeTrainingFileIfUnused(material.fileUrl);
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "TrainingMaterial",
      entityId: material.id,
      summary: `Обучение: удалён материал «${material.title}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
