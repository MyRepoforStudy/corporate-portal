import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/rbac";
import { kbSectionSchema } from "@/lib/validations/kb";
import { requireSpaceEditor } from "@/lib/kb-db";
import { accessSummary } from "@/lib/kb-audit";
import { logAudit } from "@/lib/audit";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space } = await requireSpaceEditor(params.id);
    const data = kbSectionSchema.parse(await request.json().catch(() => null));
    const section = await prisma.kbSection.create({ data: { ...data, spaceId: space.id } });
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "CREATE",
      entityType: "KbSection",
      entityId: section.id,
      summary: `База знаний «${space.department.name}»: добавлен раздел «${section.title}», доступ: ${await accessSummary(section)}`,
    });
    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
