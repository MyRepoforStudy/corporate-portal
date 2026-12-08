import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { requireHrOrAdmin, handleApiError, ApiError, apiErrorResponse } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { compassHelpInputSchema, describeCompassHelp, type CompassHelpSettings } from "@/lib/compass-help";
import { getCompassHelp, legacyHelpDepartments, saveCompassHelp } from "@/lib/compass-help-db";
import { getDictionary } from "@/lib/i18n";

// Admin -> Компас новичка -> «Тебе помогут» (HR and admin). Always per request: it reads the session.
export const dynamic = "force-dynamic";

async function employeeOptions(ids: string[]) {
  if (ids.length === 0) return [];
  return prisma.employee.findMany({
    where: { id: { in: ids } },
    select: { id: true, fullName: true, position: { select: { title: true } } },
  });
}

/**
 * The saved cards; before anything is saved - the cards the page shows today (HR and IT found by department name),
 * so that "Сохранить" without changes keeps everything as it is.
 */
export async function GET() {
  try {
    await requireHrOrAdmin();
    let settings = await getCompassHelp();
    const saved = settings !== null;
    if (!settings) {
      const { hrHead, itHead } = await legacyHelpDepartments();
      // The default texts come with their Kazakh and Korean versions, as the page shows them today.
      const [ru, kk, ko] = (["ru", "kk", "ko"] as const).map((code) => getDictionary(code).compass);
      settings = {
        showManager: true,
        cards: [
          {
            title: "HR",
            employeeId: hrHead?.id ?? null,
            text: hrHead ? null : ru.helpHrFallback,
            email: null,
            phone: null,
            translations: hrHead ? {} : { kk: { text: kk.helpHrFallback }, ko: { text: ko.helpHrFallback } },
          },
          {
            title: "IT Support",
            employeeId: itHead?.id ?? null,
            text: itHead ? null : ru.helpItFallback,
            email: null,
            phone: null,
            translations: itHead ? {} : { kk: { text: kk.helpItFallback }, ko: { text: ko.helpItFallback } },
          },
        ],
      } satisfies CompassHelpSettings;
    }
    const ids = settings.cards.map((card) => card.employeeId).filter((id): id is string => Boolean(id));
    return NextResponse.json({ settings, saved, employees: await employeeOptions(ids) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const parsed = compassHelpInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      // The first problem in words (which card, what is wrong) instead of a generic "Ошибка валидации".
      const issue = parsed.error.issues[0];
      const cardIndex = issue?.path[0] === "cards" && typeof issue.path[1] === "number" ? issue.path[1] : null;
      throw new ApiError(400, `${cardIndex !== null ? `Карточка ${cardIndex + 1}: ` : ""}${issue?.message ?? "Ошибка в данных"}`);
    }
    const settings = parsed.data;

    const ids = Array.from(new Set(settings.cards.map((card) => card.employeeId).filter((id): id is string => Boolean(id))));
    const found = await employeeOptions(ids);
    if (found.length !== ids.length) {
      throw new ApiError(400, "Одного из выбранных сотрудников уже нет в справочнике — выберите заново");
    }

    await saveCompassHelp(settings);
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "SiteSetting",
      entityId: "compass-help",
      summary: `Компас новичка, «Тебе помогут»: ${describeCompassHelp(settings)}`,
    });
    return NextResponse.json({ settings, saved: true, employees: found });
  } catch (error) {
    if (error instanceof ZodError) return apiErrorResponse(400, "Ошибка в данных");
    return handleApiError(error);
  }
}
