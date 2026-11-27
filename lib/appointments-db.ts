import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/rbac";

// Shared by the API routes of Admin -> Кадровые назначения.

/** What the admin list and the home page need about the employee. */
export const appointmentInclude = {
  employee: {
    select: {
      id: true,
      fullName: true,
      photoUrl: true,
      position: { select: { title: true } },
      department: { select: { name: true } },
    },
  },
} as const;

/** The first problem of the form in words, instead of a generic "Ошибка валидации". */
export function appointmentErrorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message ?? "Ошибка в данных" }, { status: 400 });
  }
  return handleApiError(error);
}

/** The employee must still be in the directory. */
export async function ensureEmployee(id: string): Promise<{ fullName: string }> {
  const employee = await prisma.employee.findUnique({ where: { id }, select: { fullName: true } });
  if (!employee) throw new ApiError(400, "Сотрудника уже нет в справочнике — выберите заново");
  return employee;
}
