import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { vacationSchema } from "@/lib/validations/org";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireHrOrAdmin();
    const body = await request.json();
    const data = vacationSchema.parse(body);

    const employee = await prisma.employee.update({
      where: { id: params.id },
      data,
    });

    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "Employee",
      entityId: employee.id,
      summary:
        `Изменено отсутствие сотрудника «${employee.fullName}»: ` +
        `${{ VACATION: "отпуск", SICK_LEAVE: "больничный", MATERNITY: "декрет" }[employee.absenceType]}` +
        (employee.vacationStart || employee.vacationEnd
          ? ` ${employee.vacationStart?.toISOString().slice(0, 10) ?? "…"} — ${employee.vacationEnd?.toISOString().slice(0, 10) ?? "до особого распоряжения"}`
          : " не задано"),
    });

    return NextResponse.json(employee);
  } catch (error) {
    return handleApiError(error);
  }
}
