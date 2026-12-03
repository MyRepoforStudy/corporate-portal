import { NextResponse } from "next/server";
import type { AbsenceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { buildDepartmentTree, type DepartmentNode } from "@/lib/org-tree";
import { UNKNOWN_BIRTH_YEAR } from "@/lib/birthdays";
import { buildXlsx, type XlsxCell, type XlsxColumn } from "@/lib/xlsx-write";

export const dynamic = "force-dynamic";

const ABSENCE_LABELS: Record<AbsenceType, string> = {
  VACATION: "Отпуск",
  SICK_LEAVE: "Больничный",
  MATERNITY: "Декрет",
};

const COLUMNS: XlsxColumn[] = [
  { header: "ФИО", width: 34 },
  { header: "Должность", width: 32 },
  { header: "Подразделение", width: 36 },
  { header: "Полный путь", width: 70 },
  { header: "E-mail", width: 32 },
  { header: "Телефон", width: 18 },
  { header: "Локация", width: 26 },
  { header: "Рабочее место", width: 24 },
  { header: "Дата рождения", width: 14 },
  { header: "Дата приёма", width: 13 },
  { header: "Направление", width: 28 },
  { header: "О себе", width: 40 },
  { header: "Отсутствие", width: 13 },
  { header: "Отсутствие с", width: 13 },
  { header: "Отсутствие по", width: 14 },
  { header: "Фото", width: 7 },
  { header: "Логин", width: 16 },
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

    const [departments, employees] = await Promise.all([
      prisma.department.findMany(),
      prisma.employee.findMany({
        include: { position: true, workplace: true, user: { select: { ldapUid: true } } },
        orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
      }),
    ]);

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
            e.position.title,
            node.name,
            here.join(" › "),
            e.email,
            e.phone,
            e.location,
            place ? [place.building, `${place.floor} этаж`, place.room, place.deskNumber].filter(Boolean).join(" · ") : null,
            birthdayCell(e.birthDate),
            e.hireDate,
            e.activityArea,
            e.bio,
            e.vacationStart ? ABSENCE_LABELS[e.absenceType] : null,
            e.vacationStart,
            e.vacationStart ? e.vacationEnd : null,
            e.photoUrl ? "есть" : null,
            e.user?.ldapUid,
          ]);
        }
        walk(node.children, here);
      }
    };
    walk(buildDepartmentTree(departments, employees), []);

    const file = buildXlsx("Сотрудники", COLUMNS, rows);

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
        "Content-Disposition": `attachment; filename="employees-${today}.xlsx"; filename*=UTF-8''${encodeURIComponent(`Сотрудники ${today}.xlsx`)}`,
        "Content-Length": String(file.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
