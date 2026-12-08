import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireSession } from "@/lib/rbac";
import { getLocale } from "@/lib/i18n";
import { pickText } from "@/lib/i18n/content";

export const dynamic = "force-dynamic";

// People for the pickers of the knowledge base (editors of a space, readers of a closed section): portal accounts
// whose name matches. The same names any employee already finds through the search in the header.
export async function GET(request: NextRequest) {
  try {
    await requireSession();
    const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) return NextResponse.json({ users: [] });
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { displayName: { contains: q, mode: "insensitive" } },
          { employee: { fullName: { contains: q, mode: "insensitive" } } },
        ],
      },
      select: {
        id: true,
        displayName: true,
        employee: { select: { fullName: true, department: { select: { name: true, translations: true } } } },
      },
      orderBy: { displayName: "asc" },
      take: 10,
    });
    const locale = getLocale();
    return NextResponse.json({
      users: users.map((user) => ({
        id: user.id,
        name: user.employee?.fullName ?? user.displayName,
        department: user.employee
          ? pickText(user.employee.department.translations, "name", user.employee.department.name, locale)
          : null,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
