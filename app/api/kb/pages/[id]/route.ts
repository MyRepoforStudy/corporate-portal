import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError } from "@/lib/rbac";
import { kbPageUpdateSchema } from "@/lib/validations/kb";
import { requirePageEditor } from "@/lib/kb-db";
import { removeKbFile } from "@/lib/kb-files";
import { logAudit } from "@/lib/audit";
import { readTranslations } from "@/lib/i18n/content";

// Saving a page. A changed title or text becomes a new version in its history (the text itself is not copied to the
// audit log: the log only says who published, hid, moved, restored or deleted what).
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space, page: before } = await requirePageEditor(params.id);
    const data = kbPageUpdateSchema.parse(await request.json().catch(() => null));

    if (data.sectionId !== before.sectionId) {
      const target = await prisma.kbSection.findUnique({ where: { id: data.sectionId }, select: { spaceId: true } });
      if (!target || target.spaceId !== space.id) {
        throw new ApiError(400, "Страницу можно перенести только в раздел этого же пространства");
      }
    }

    // The translations are part of the text: a changed Kazakh or Korean text is a new version too.
    const translations = data.translations ?? readTranslations(before.translations);
    const textChanged =
      data.title !== before.title ||
      data.content !== before.content ||
      JSON.stringify(translations) !== JSON.stringify(readTranslations(before.translations));
    const page = await prisma.kbPage.update({
      where: { id: before.id },
      data: {
        ...data,
        translations,
        updatedById: ctx.viewer.userId,
        ...(textChanged
          ? {
              versions: {
                create: { title: data.title, content: data.content, translations, authorId: ctx.viewer.userId },
              },
            }
          : {}),
      },
      include: { section: { select: { title: true } } },
    });

    const notes = [
      before.isPublished !== page.isPublished ? (page.isPublished ? "опубликована" : "снята в черновики") : null,
      before.sectionId !== page.sectionId ? `перенесена в раздел «${page.section.title}»` : null,
    ].filter(Boolean);
    if (notes.length > 0) {
      await logAudit({
        actorId: ctx.viewer.userId,
        action: "UPDATE",
        entityType: "KbPage",
        entityId: page.id,
        summary: `База знаний «${space.department.name}»: страница «${page.title}» ${notes.join(", ")}`,
      });
    }
    return NextResponse.json(page);
  } catch (error) {
    return handleApiError(error);
  }
}

// With its history and its files (they go from the disk too).
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, space, page } = await requirePageEditor(params.id);
    const files = await prisma.kbFile.findMany({ where: { pageId: page.id }, select: { storedName: true } });
    await prisma.kbPage.delete({ where: { id: page.id } });
    await Promise.all(files.map((file) => removeKbFile(file.storedName)));
    await logAudit({
      actorId: ctx.viewer.userId,
      action: "DELETE",
      entityType: "KbPage",
      entityId: page.id,
      summary: `База знаний «${space.department.name}»: удалена страница «${page.title}»${
        files.length > 0 ? ` вместе с файлами (${files.length})` : ""
      }`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
