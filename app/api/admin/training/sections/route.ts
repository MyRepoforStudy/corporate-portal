import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { trainingSectionSchema } from "@/lib/validations/training";
import { logAudit } from "@/lib/audit";

// Admin -> Обучение: every section with all its materials, drafts included (employees read /training instead).
export async function GET() {
  try {
    await requireHrOrAdmin();
    const sections = await prisma.trainingSection.findMany({
      orderBy: [{ order: "asc" }, { title: "asc" }],
      include: { materials: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] } },
    });
    return NextResponse.json(sections);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const data = trainingSectionSchema.parse(await request.json().catch(() => null));
    const section = await prisma.trainingSection.create({ data });
    await logAudit({
      actorId: session.user.id,
      action: "CREATE",
      entityType: "TrainingSection",
      entityId: section.id,
      summary: `Обучение: добавлен раздел «${section.title}»`,
    });
    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
