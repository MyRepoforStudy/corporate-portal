import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { appointmentSchema } from "@/lib/validations/appointment";
import { appointmentErrorResponse, appointmentInclude, ensureEmployee } from "@/lib/appointments-db";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const data = appointmentSchema.parse(await request.json().catch(() => null));
    const employee = await ensureEmployee(data.employeeId);
    const appointment = await prisma.appointment.update({ where: { id: params.id }, data, include: appointmentInclude });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "Appointment",
      entityId: appointment.id,
      summary: `Изменено кадровое назначение: ${employee.fullName} — ${data.positionTitle} с ${data.appointedAt.toISOString().slice(0, 10)}`,
    });
    return NextResponse.json(appointment);
  } catch (error) {
    return appointmentErrorResponse(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireHrOrAdmin();
    const appointment = await prisma.appointment.delete({
      where: { id: params.id },
      include: { employee: { select: { fullName: true } } },
    });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "Appointment",
      entityId: appointment.id,
      summary: `Удалено кадровое назначение: ${appointment.employee.fullName} — ${appointment.positionTitle}`,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
