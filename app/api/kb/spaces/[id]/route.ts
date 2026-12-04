import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/rbac";
import { kbSpaceUpdateSchema } from "@/lib/validations/kb";
import { requireSpaceEditor } from "@/lib/kb-db";
import { logAudit } from "@/lib/audit";

// The line under the name of the space: its editors and managers write it.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space } = await requireSpaceEditor(params.id);
    const data = kbSpaceUpdateSchema.parse(await request.json().catch(() => null));
    const updated = await prisma.kbSpace.update({ where: { id: space.id }, data });
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "UPDATE",
      entityType: "KbSpace",
      entityId: space.id,
      summary: `База знаний «${space.department.name}»: изменено описание пространства`,
    });
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
