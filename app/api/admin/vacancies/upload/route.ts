import { NextResponse, type NextRequest } from "next/server";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { saveUploadedImage } from "@/lib/upload";

// A photo for a vacancy (Admin -> Вакансии): the cover or a photo inside the description. Same rules as every
// other image upload: PNG/JPEG/WEBP/GIF, up to 5 MB, into public/uploads (seen only by signed-in employees).
export async function POST(request: NextRequest) {
  try {
    await requireHrOrAdmin();
    const formData = await request.formData();
    const url = await saveUploadedImage(formData.get("image"));
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
