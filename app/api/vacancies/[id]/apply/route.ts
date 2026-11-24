import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/rbac";
import { getVacancySettings } from "@/lib/vacancy-settings-db";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { applicantFromUser, buildApplicationEmail } from "@/lib/vacancy-email";
import { checkResume, ResumeFileError, RESUME_MAX_BYTES } from "@/lib/resume-file";
import { allowAction } from "@/lib/rate-limit";
import { COVER_LETTER_MAX, isPostingOpen } from "@/lib/job-postings";

// An employee applies for an internal vacancy: the resume and the employee's data go by e-mail to the HR
// mailbox set in Admin -> Вакансии. Deliberately NOTHING about the application is kept: no table, no audit
// record, no notification - so nobody in the portal (admins included) can find out who applied for what.
// The file only lives in the memory of this request.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireSession();

    const posting = await prisma.jobPosting.findUnique({
      where: { id: params.id },
      include: { department: true },
    });
    if (!posting || !isPostingOpen(posting)) {
      throw new ApiError(404, "Вакансия закрыта или не найдена");
    }

    const settings = await getVacancySettings();
    if (!settings.hrEmail || !isEmailConfigured()) {
      throw new ApiError(503, "Приём откликов пока не настроен. Обратитесь в HR.");
    }

    // The whole form is read into memory: refuse an oversized one before reading it (the cover letter and the
    // form encoding need far less than the extra 256 KB).
    const declaredSize = Number(request.headers.get("content-length") ?? 0);
    if (declaredSize > RESUME_MAX_BYTES + 256 * 1024) throw new ApiError(413, "Файл больше 10 МБ");

    const form = await request.formData();
    const file = form.get("resume");
    if (!(file instanceof File)) throw new ApiError(400, "Приложите резюме");
    if (file.size > RESUME_MAX_BYTES) throw new ApiError(400, "Файл больше 10 МБ");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let attachment: { filename: string; contentType: string };
    try {
      attachment = checkResume(file.name, bytes);
    } catch (error) {
      if (error instanceof ResumeFileError) throw new ApiError(400, error.message);
      throw error;
    }

    const letter = form.get("coverLetter");
    const coverLetter = typeof letter === "string" ? letter.trim().slice(0, COVER_LETTER_MAX) : "";

    // Counted only for well-formed applications, so a mistake in the form does not use up the limit.
    if (!allowAction(`vacancy-apply:${session.user.id}`, 5, 10 * 60_000)) {
      throw new ApiError(429, "Слишком много отправок подряд. Попробуйте через несколько минут.");
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { employee: { include: { position: true, department: true } } },
    });
    if (!user) throw new ApiError(401, "Unauthorized");

    const applicant = applicantFromUser(user);

    const mail = buildApplicationEmail({
      posting: { title: posting.title, department: posting.department?.name ?? null },
      applicant,
      coverLetter: coverLetter || null,
      sentAt: new Date(),
    });

    try {
      await sendEmail({
        to: settings.hrEmail,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: applicant.email,
        attachments: [{ filename: attachment.filename, content: Buffer.from(bytes), contentType: attachment.contentType }],
        required: true,
      });
    } catch (error) {
      // No personal data in the server log: just that it failed and why.
      console.error("Vacancy application e-mail failed:", error instanceof Error ? error.message : String(error));
      throw new ApiError(502, "Не удалось отправить резюме в HR. Попробуйте позже.");
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
