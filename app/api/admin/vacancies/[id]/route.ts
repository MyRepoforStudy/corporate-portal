import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { jobPostingSchema } from "@/lib/validations/vacancy";
import { logAudit } from "@/lib/audit";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const data = jobPostingSchema.parse(await request.json().catch(() => null));
    const posting = await prisma.jobPosting.update({ where: { id: params.id }, data });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "JobPosting",
      entityId: posting.id,
      summary: `Изменена вакансия «${posting.title}»${posting.isOpen ? "" : " (закрыта)"}`,
    });
    return NextResponse.json(posting);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const posting = await prisma.jobPosting.delete({ where: { id: params.id } });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "JobPosting",
      entityId: posting.id,
      summary: `Удалена вакансия «${posting.title}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
