import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/rbac";
import { loadKbContext, searchKbPages } from "@/lib/kb-db";
import { getLocale } from "@/lib/i18n";
import { localize, localizeStaff } from "@/lib/i18n/content";
import { localizeDepartment } from "@/lib/i18n/department";

const LIMIT = 5;

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const locale = getLocale();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    if (!q || q.length < 2) {
      return NextResponse.json({ employees: [], departments: [], rooms: [], kbPages: [] });
    }

    // A department or a room is found by its Russian name and, for a Kazakh or Korean reader, by its translation too.
    const translatedName =
      locale === "ru" ? [] : [{ translations: { path: [locale, "name"], string_contains: q } }];

    const [employees, departments, rooms, kbPages] = await Promise.all([
      prisma.employee.findMany({
        where: {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        include: { department: true, position: true },
        orderBy: { fullName: "asc" },
        take: LIMIT,
      }),
      prisma.department.findMany({
        where: { OR: [{ name: { contains: q, mode: "insensitive" } }, ...translatedName] },
        orderBy: { name: "asc" },
        take: LIMIT,
      }),
      prisma.room.findMany({
        where: { OR: [{ name: { contains: q, mode: "insensitive" } }, ...translatedName] },
        orderBy: { name: "asc" },
        take: LIMIT,
      }),
      // Knowledge-base pages: only those this employee may read (lib/kb-access.ts), found by title or text.
      loadKbContext(session, locale).then((ctx) => searchKbPages(ctx, q, LIMIT)),
    ]);

    // Names, positions and departments in the reader's language.
    return NextResponse.json({
      employees: employees.map((employee) => localizeStaff(employee, locale)),
      departments: departments.map((department) => localizeDepartment(department, locale)),
      rooms: rooms.map((room) => localize(room, ["name"], locale)),
      kbPages,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
