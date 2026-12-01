import { VacanciesAdmin } from "@/components/admin/vacancies-admin";
import { getVacancySettings } from "@/lib/vacancy-settings-db";
import { getVacancyInfo } from "@/lib/vacancy-info-db";
import { emailSender, emailServerHost } from "@/lib/email";
import { getDictionary, getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

// Admin -> Вакансии (HR and admin): the job board, the HR mailbox, the state of the mail server
// and the «Работа в БНК» block of the vacancies page.
export default async function AdminVacanciesPage() {
  const [settings, { info, saved }] = await Promise.all([getVacancySettings(), getVacancyInfo()]);
  return (
    <VacanciesAdmin
      initialSettings={settings}
      mailServer={emailServerHost()}
      mailSender={emailSender()}
      info={{ initial: info, saved, previewTitle: getDictionary(getLocale()).vacancies.infoTitle }}
    />
  );
}
