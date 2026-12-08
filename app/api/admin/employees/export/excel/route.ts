import { NextResponse } from "next/server";
import type { AbsenceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { buildDepartmentTree, type DepartmentNode } from "@/lib/org-tree";
import { UNKNOWN_BIRTH_YEAR } from "@/lib/birthdays";
import { buildXlsx, type XlsxCell, type XlsxColumn } from "@/lib/xlsx-write";
import { getLocale } from "@/lib/i18n";
import { getAdminDictionary, type AdminDictionary } from "@/lib/i18n/admin";
import { localize, pickText } from "@/lib/i18n/content";
import { formatFloor } from "@/lib/i18n/format";

export const dynamic = "force-dynamic";

type ColumnKey = keyof AdminDictionary["excelExport"]["columns"];

const COLUMN_WIDTHS: [ColumnKey, number][] = [
  ["fullName", 34],
  ["position", 32],
  ["department", 36],
  ["path", 70],
  ["email", 32],
  ["phone", 18],
  ["location", 26],
  ["workplace", 24],
  ["birthDate", 14],
  ["hireDate", 13],
  ["activityArea", 28],
  ["bio", 40],
  ["absence", 13],
  ["absenceFrom", 13],
  ["absenceTo", 14],
  ["photo", 7],
  ["login", 16],
];

const pad = (n: number) => String(n).padStart(2, "0");

/** A birthday imported without a year is stored in UNKNOWN_BIRTH_YEAR: only "ДД.ММ" is known then. */
function birthdayCell(date: Date | null): XlsxCell {
  if (!date) return null;
  if (date.getUTCFullYear() === UNKNOWN_BIRTH_YEAR) return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}`;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Admin -> Сотрудники -> «Экспорт в Excel» (HR and admin): every employee with everything the portal keeps about
 * them, in the order of the org chart (department by department, the most senior first). Personal data: the file
 * is built on request, never stored, and each export goes to the audit log.
 */
export async function GET() {
  try {
    const session = await requireHrOrAdmin();
    // The headers, the names of departments and positions in the language of the one who exports.
    const locale = getLocale();
    const t = getAdminDictionary(locale);
    const columns: XlsxColumn[] = COLUMN_WIDTHS.map(([key, width]) => ({ header: t.excelExport.columns[key], width }));
    const absenceLabels: Record<AbsenceType, string> = t.employees.absenceTypes;

    const [departmentRows, employees] = await Promise.all([
      prisma.department.findMany(),
      prisma.employee.findMany({
        include: { position: true, workplace: true, user: { select: { ldapUid: true } } },
        orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
      }),
    ]);

    const departments = departmentRows.map((department) => localize(department, ["name"], locale));
    const byId = new Map(employees.map((employee) => [employee.id, employee]));
    const rows: XlsxCell[][] = [];
    const walk = (nodes: DepartmentNode[], path: string[]) => {
      for (const node of nodes) {
        const here = [...path, node.name];
        for (const member of node.employees) {
          const e = byId.get(member.id)!;
          const place = e.workplace;
          rows.push([
            e.fullName,
            pickText(e.position.translations, "title", e.position.title, locale),
            node.name,
            here.join(" › "),
            e.email,
            e.phone,
            e.location,
            place ? [place.building, formatFloor(place.floor, locale), place.room, place.deskNumber].filter(Boolean).join(" · ") : null,
            birthdayCell(e.birthDate),
            e.hireDate,
            e.activityArea,
            e.bio,
            e.vacationStart ? absenceLabels[e.absenceType] : null,
            e.vacationStart,
            e.vacationStart ? e.vacationEnd : null,
            e.photoUrl ? t.excelExport.hasPhoto : null,
            e.user?.ldapUid,
          ]);
        }
        walk(node.children, here);
      }
    };
    walk(buildDepartmentTree(departments, employees), []);

    const file = buildXlsx(t.excelExport.sheet, columns, rows);

    await logAudit({
      actorId: session.user.id,
      action: "EXPORT",
      entityType: "Employee",
      summary: `Выгрузка сотрудников в Excel: ${rows.length} чел.`,
    });

    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Almaty" }).format(new Date());
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="employees-${today}.xlsx"; filename*=UTF-8''${encodeURIComponent(`${t.excelExport.sheet} ${today}.xlsx`)}`,
        "Content-Length": String(file.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
