import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, handleApiError } from "@/lib/rbac";

// Always per request (it reads the session); without this the build tries to pre-render the GET.
export const dynamic = "force-dynamic";

// Admin -> Предложения (admin only): new ones first, then the newest.
export async function GET() {
  try {
    await requireAdmin();
    const suggestions = await prisma.suggestion.findMany({
      include: { author: { select: { displayName: true, email: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 500,
    });
    return NextResponse.json(suggestions);
  } catch (error) {
    return handleApiError(error);
  }
}
