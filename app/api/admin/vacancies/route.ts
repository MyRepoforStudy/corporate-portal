import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { jobPostingSchema } from "@/lib/validations/vacancy";
import { logAudit } from "@/lib/audit";

// Admin -> Вакансии: the internal job board (HR and admin).
export async function GET() {
  try {
    await requireHrOrAdmin();
    const postings = await prisma.jobPosting.findMany({
      include: { department: { select: { id: true, name: true, icon: true } } },
      orderBy: [{ isOpen: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(postings);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const data = jobPostingSchema.parse(await request.json().catch(() => null));
    const posting = await prisma.jobPosting.create({ data });
    await logAudit({
      actorId: session.user.id,
      action: "CREATE",
      entityType: "JobPosting",
      entityId: posting.id,
      summary: `Опубликована вакансия «${posting.title}»${posting.isOpen ? "" : " (закрыта)"}`,
    });
    return NextResponse.json(posting, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
