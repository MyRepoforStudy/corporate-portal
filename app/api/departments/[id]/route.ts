import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { departmentCuratorSchema, departmentSchema } from "@/lib/validations/org";
import { logAudit } from "@/lib/audit";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireHrOrAdmin();
    const body = await request.json();
    const data = departmentSchema.parse(body);

    if (data.parentId === params.id) {
      return NextResponse.json(
        { error: "Отдел не может быть родителем самого себя" },
        { status: 400 }
      );
    }

    const department = await prisma.department.update({
      where: { id: params.id },
      data,
    });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "Department",
      entityId: department.id,
      summary: `Изменён отдел «${department.name}»`,
    });
    return NextResponse.json(department);
  } catch (error) {
    return handleApiError(error);
  }
}

// Who oversees the block on the first page of the org chart (Admin -> Отделы); only this field changes.
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireHrOrAdmin();
    const { curatorEmployeeId } = departmentCuratorSchema.parse(await request.json());

    const curator = curatorEmployeeId
      ? await prisma.employee.findUnique({ where: { id: curatorEmployeeId }, select: { fullName: true } })
      : null;
    if (curatorEmployeeId && !curator) {
      throw new ApiError(400, "Сотрудник не найден — обновите страницу");
    }

    const person = { select: { id: true, fullName: true, photoUrl: true, position: { select: { title: true } } } };
    const department = await prisma.department.update({
      where: { id: params.id },
      data: { curatorEmployeeId },
      include: { _count: { select: { employees: true } }, headEmployee: person, curatorEmployee: person },
    });
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "Department",
      entityId: department.id,
      summary: curator
        ? `Оргструктура: блок «${department.name}» курирует ${curator.fullName}`
        : `Оргструктура: у блока «${department.name}» убран куратор`,
    });
    return NextResponse.json(department);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireHrOrAdmin();
    const department = await prisma.department.delete({ where: { id: params.id } });
    await logAudit({
      actorId: session.user.id,
      action: "DELETE",
      entityType: "Department",
      entityId: department.id,
      summary: `Удалён отдел «${department.name}»`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
