import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/rbac";
import { requirePageEditor } from "@/lib/kb-db";
import { removeKbFile, saveKbFile } from "@/lib/kb-files";
import { kbFileUrl } from "@/lib/kb";

// "image" - a picture for the text of the page (the editor puts ![](/api/kb/files/<id>) into it); "file" - an
// attachment listed under the page.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { ctx, page } = await requirePageEditor(params.id);
    const formData = await request.formData();
    const image = formData.get("image");
    const saved = image !== null ? await saveKbFile(image, "image") : await saveKbFile(formData.get("file"), "file");
    try {
      const file = await prisma.kbFile.create({ data: { ...saved, pageId: page.id, uploadedById: ctx.viewer.userId } });
      return NextResponse.json(
        { id: file.id, url: kbFileUrl(file.id), fileName: file.fileName, size: file.size, isImage: file.isImage },
        { status: 201 }
      );
    } catch (error) {
      await removeKbFile(saved.storedName);
      throw error;
    }
  } catch (error) {
    return handleApiError(error);
  }
}
