import { NextResponse, type NextRequest } from "next/server";
import { requireHrOrAdmin, handleApiError } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { vacancySettingsInputSchema } from "@/lib/vacancy-settings";
import { getVacancySettings, saveVacancySettings } from "@/lib/vacancy-settings-db";

// The HR mailbox that receives the resumes. Every change is in the audit log (where the resumes go matters).
export async function PUT(request: NextRequest) {
  try {
    const session = await requireHrOrAdmin();
    const input = vacancySettingsInputSchema.parse(await request.json().catch(() => null));
    const before = await getVacancySettings();
    const saved = await saveVacancySettings({ hrEmail: input.hrEmail });
    if (before.hrEmail !== saved.hrEmail) {
      await logAudit({
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "SiteSetting",
        entityId: "vacancies",
        summary: `Почта для резюме: ${before.hrEmail ?? "не задана"} → ${saved.hrEmail ?? "не задана"}`,
      });
    }
    return NextResponse.json(saved);
  } catch (error) {
    return handleApiError(error);
  }
}
