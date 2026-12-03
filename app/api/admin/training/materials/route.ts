import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { trainingMaterialSchema } from "@/lib/validations/training";
import { requireTrainingSection } from "@/lib/training-db";
import { logAudit } from "@/lib/audit";

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const data = trainingMaterialSchema.parse(await request.json().catch(() => null));
    await requireTrainingSection(data.sectionId);
    const material = await prisma.trainingMaterial.create({ data });
    await logAudit({
      actorId: session.user.id,
      action: "CREATE",
      entityType: "TrainingMaterial",
      entityId: material.id,
      summary: `Обучение: добавлен материал «${material.title}»${material.isPublished ? "" : " (черновик)"}`,
    });
    return NextResponse.json(material, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
