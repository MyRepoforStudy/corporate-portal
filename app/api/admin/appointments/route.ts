import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { appointmentSchema } from "@/lib/validations/appointment";
import { appointmentErrorResponse, appointmentInclude, ensureEmployee } from "@/lib/appointments-db";

// Admin -> Кадровые назначения (HR and admin): the appointments shown on the home page.

export async function GET() {
  try {
    await requireHrOrAdmin();
    const appointments = await prisma.appointment.findMany({
      include: appointmentInclude,
      orderBy: [{ appointedAt: "desc" }, { createdAt: "desc" }],
      take: 300,
    });
    return NextResponse.json(appointments);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const data = appointmentSchema.parse(await request.json().catch(() => null));
    const employee = await ensureEmployee(data.employeeId);
    const appointment = await prisma.appointment.create({ data, include: appointmentInclude });
    await logAudit({
      actorId: session.user.id,
      action: "CREATE",
      entityType: "Appointment",
      entityId: appointment.id,
      summary: `Кадровое назначение: ${employee.fullName} — ${data.positionTitle} с ${data.appointedAt.toISOString().slice(0, 10)}`,
    });
    return NextResponse.json(appointment, { status: 201 });
  } catch (error) {
    return appointmentErrorResponse(error);
  }
}
