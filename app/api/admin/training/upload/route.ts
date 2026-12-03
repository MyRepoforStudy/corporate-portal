import { NextResponse, type NextRequest } from "next/server";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { saveUploadedDocument, saveUploadedImage } from "@/lib/upload";
import { TRAINING_FILE_MAX_BYTES } from "@/lib/training";

// Admin -> Обучение: "file" is the file of a material (PDF, Word, Excel, PowerPoint, up to 50 MB); "image" is a
// photo inside its text (as everywhere: PNG/JPEG/WEBP/GIF up to 5 MB). Both go to public/uploads, which only
// signed-in employees can open.
export async function POST(request: NextRequest) {
  try {
    await requireHrOrAdmin();
    const formData = await request.formData();
    const image = formData.get("image");
    if (image !== null) {
      const url = await saveUploadedImage(image);
      return NextResponse.json({ url }, { status: 201 });
    }
    const file = await saveUploadedDocument(formData.get("file"), TRAINING_FILE_MAX_BYTES);
    return NextResponse.json(file, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
