import { NextResponse, type NextRequest } from "next/server";
import { requireHrOrAdmin, handleApiError, ApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { describeVacancyInfo, vacancyInfoIssue, vacancyInfoSchema } from "@/lib/vacancy-info";
import { saveVacancyInfo } from "@/lib/vacancy-info-db";

// Admin -> Вакансии -> «Условия работы на странице вакансий» (HR and admin). Every change goes to the audit log.
export async function PUT(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const parsed = vacancyInfoSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, vacancyInfoIssue(parsed.error));
    const info = await saveVacancyInfo(parsed.data);
    await logAudit({
      actorId: session.user.id,
      action: "UPDATE",
      entityType: "SiteSetting",
      entityId: "vacancy-info",
      summary: `Условия работы на странице вакансий: ${describeVacancyInfo(info)}`,
    });
    return NextResponse.json({ info, saved: true });
  } catch (error) {
    return handleApiError(error);
  }
}
