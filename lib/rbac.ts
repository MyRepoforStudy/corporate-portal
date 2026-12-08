import { getServerSession, type Session } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocale, type Locale } from "@/lib/i18n";
import { translateApiMessage, translateFlattened } from "@/lib/i18n/api-messages";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireSession(): Promise<Session> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new ApiError(401, "Unauthorized");
  }
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    throw new ApiError(403, "Forbidden");
  }
  return session;
}

export async function requireHrOrAdmin(): Promise<Session> {
  const session = await requireSession();
  if (session.user.role !== "ADMIN" && session.user.role !== "HR") {
    throw new ApiError(403, "Forbidden");
  }
  return session;
}

// canBookRooms is read fresh from the DB rather than trusted off the JWT,
// since the JWT is only refreshed on next login - an Admin revoking booking
// access should take effect immediately, not after the user's session expires.
export async function requireBookingPermission(): Promise<Session> {
  const session = await requireSession();
  if (session.user.role === "ADMIN") {
    return session;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { canBookRooms: true },
  });
  if (!user?.canBookRooms) {
    throw new ApiError(403, "Бронирование переговорных недоступно. Обратитесь к администратору.");
  }
  return session;
}

/** The reader's language for a message of the API; Russian outside a request (scripts, tests). */
function requestLocale(): Locale {
  try {
    return getLocale();
  } catch {
    return "ru";
  }
}

/** An error answer in the reader's language (the message is written in Russian, see lib/i18n/api-messages.ts). */
export function apiErrorResponse(status: number, message: string): NextResponse {
  return NextResponse.json({ error: translateApiMessage(message, requestLocale()) }, { status });
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return apiErrorResponse(error.status, error.message);
  }

  if (error instanceof ZodError) {
    const locale = requestLocale();
    return NextResponse.json(
      {
        error: translateApiMessage("Ошибка валидации", locale),
        details: translateFlattened(error.flatten(), locale),
      },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return apiErrorResponse(409, "Запись с такими данными уже существует");
    }
    if (error.code === "P2003") {
      return apiErrorResponse(409, "Запись используется в других данных, удаление невозможно");
    }
    if (error.code === "P2025") {
      return apiErrorResponse(404, "Запись не найдена");
    }
  }

  console.error(error);
  return apiErrorResponse(500, "Internal Server Error");
}
