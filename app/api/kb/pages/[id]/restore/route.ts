import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError } from "@/lib/rbac";
import { kbRestoreSchema } from "@/lib/validations/kb";
import { requirePageEditor } from "@/lib/kb-db";
import { logAudit } from "@/lib/audit";
import { readTranslations } from "@/lib/i18n/content";

// Brings an old version back: its title and text become the page's current ones and a new version at the top of
// the history, so the state before the restore is never lost either.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space, page } = await requirePageEditor(params.id);
    const { versionId } = kbRestoreSchema.parse(await request.json().catch(() => null));
    const version = await prisma.kbPageVersion.findUnique({ where: { id: versionId } });
    if (!version || version.pageId !== page.id) throw new ApiError(404, "Версия не найдена — обновите страницу");

    // The translations come back with the text they were saved with.
    const translations = readTranslations(version.translations);
    const restored = await prisma.kbPage.update({
      where: { id: page.id },
      data: {
        title: version.title,
        content: version.content,
        translations,
        updatedById: ctx.viewer.userId,
        versions: {
          create: { title: version.title, content: version.content, translations, authorId: ctx.viewer.userId },
        },
      },
    });
    const when = version.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "short", timeStyle: "short" });
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "UPDATE",
      entityType: "KbPage",
      entityId: page.id,
      summary: `База знаний «${space.department.name}»: страница «${restored.title}» — восстановлена версия от ${when}`,
    });
    return NextResponse.json(restored);
  } catch (error) {
    return handleApiError(error);
  }
}
