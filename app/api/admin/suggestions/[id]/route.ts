import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, handleApiError } from "@/lib/rbac";
import { suggestionStatusSchema } from "@/lib/validations/suggestion";
import { logAudit } from "@/lib/audit";

/** Marks a suggestion as done (or back to new). */
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin();
    const { status } = suggestionStatusSchema.parse(await request.json().catch(() => null));
    const suggestion = await prisma.suggestion.update({ where: { id: params.id }, data: { status } });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "Suggestion",
      entityId: suggestion.id,
      summary: status === "DONE" ? "Предложение отмечено как сделанное" : "Предложение возвращено в новые",
    });
    return NextResponse.json(suggestion);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin();
    const suggestion = await prisma.suggestion.delete({ where: { id: params.id } });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "Suggestion",
      entityId: suggestion.id,
      summary: "Удалено предложение",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
