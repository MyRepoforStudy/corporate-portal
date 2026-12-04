import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/rbac";
import { kbPageCreateSchema } from "@/lib/validations/kb";
import { requireSectionEditor } from "@/lib/kb-db";
import { logAudit } from "@/lib/audit";

// A new page starts as an empty draft: the editor opens it at once, so pictures and files can be attached to it
// before it is first published.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space, sectionId } = await requireSectionEditor(params.id);
    const { title } = kbPageCreateSchema.parse(await request.json().catch(() => null));
    const last = await prisma.kbPage.findFirst({ where: { sectionId }, orderBy: { order: "desc" }, select: { order: true } });
    const page = await prisma.kbPage.create({
      data: {
        sectionId,
        title,
        isPublished: false,
        order: Math.min((last?.order ?? -1) + 1, 1000),
        updatedById: ctx.viewer.userId,
        versions: { create: { title, content: "", authorId: ctx.viewer.userId } },
      },
    });
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "CREATE",
      entityType: "KbPage",
      entityId: page.id,
      summary: `База знаний «${space.department.name}»: создана страница «${page.title}» (черновик)`,
    });
    return NextResponse.json(page, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
