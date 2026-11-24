import { NextResponse } from "next/server";
import { requireHrOrAdmin, handleApiError, ApiError } from "@/lib/rbac";
import { describeEmailError, isEmailConfigured, sendEmail } from "@/lib/email";
import { buildTestEmail } from "@/lib/vacancy-email";
import { getVacancySettings } from "@/lib/vacancy-settings-db";

// "Отправить тестовое письмо": checks on the real server that the mail server works and the HR address is right.
export async function POST() {
  try {
    await requireHrOrAdmin();
    const settings = await getVacancySettings();
    if (!settings.hrEmail) throw new ApiError(400, "Сначала сохраните почту HR");
    if (!isEmailConfigured()) {
      throw new ApiError(503, "Почтовый сервер не настроен: задайте SMTP_HOST и остальные SMTP_* в .env сервера");
    }
    const mail = buildTestEmail(settings.hrEmail, new Date());
    try {
      await sendEmail({ to: settings.hrEmail, subject: mail.subject, html: mail.html, text: mail.text, required: true });
    } catch (error) {
      throw new ApiError(502, describeEmailError(error));
    }
    return NextResponse.json({ ok: true, to: settings.hrEmail });
  } catch (error) {
    return handleApiError(error);
  }
}
