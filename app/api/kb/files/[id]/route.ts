import { NextResponse, type NextRequest } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError } from "@/lib/rbac";
import { loadPage, requireKbContext, requirePageEditor } from "@/lib/kb-db";
import { kbFilePath, removeKbFile } from "@/lib/kb-files";
import { logAudit } from "@/lib/audit";

const NOT_FOUND = () => NextResponse.json({ error: "Не найдено" }, { status: 404 });

/** filename="..." for old browsers (ASCII only) and filename*=UTF-8''... with the real name. */
function contentDisposition(kind: "inline" | "attachment", fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

// A file of a page, only for someone who may read that page right now (lib/kb-access.ts); to anyone else it does
// not exist (404, like a page they may not read). Pictures and PDF open in the browser, everything else downloads.
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireKbContext();
    const file = await prisma.kbFile.findUnique({ where: { id: params.id } });
    if (!file) return NOT_FOUND();
    if (!(await loadPage(ctx, file.pageId))) return NOT_FOUND();

    const filePath = kbFilePath(file.storedName);
    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile()) return NOT_FOUND();

    const inline = file.isImage || file.mimeType.startsWith("image/") || file.mimeType === "application/pdf";
    // Streamed instead of read into memory whole: an attachment can be 50 MB.
    const body = Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream<Uint8Array>;
    return new NextResponse(body, {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(info.size),
        "Content-Disposition": contentDisposition(inline ? "inline" : "attachment", file.fileName),
        "X-Content-Type-Options": "nosniff",
        // private: no shared cache keeps a copy; short: a reader whose access is taken away stops getting it soon.
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return NOT_FOUND();
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const file = await prisma.kbFile.findUnique({ where: { id: params.id } });
    if (!file) throw new ApiError(404, "Файл не найден — обновите страницу");
    const { ctx, space, page } = await requirePageEditor(file.pageId);
    await prisma.kbFile.delete({ where: { id: file.id } });
    await removeKbFile(file.storedName);
    if (!file.isImage) {
      await logAudit({
        actorId: ctx.viewer.userId,
        action: "DELETE",
        entityType: "KbFile",
        entityId: file.id,
        summary: `База знаний «${space.department.name}»: со страницы «${page.title}» удалён файл «${file.fileName}»`,
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
