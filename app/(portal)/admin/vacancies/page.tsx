import { VacanciesAdmin } from "@/components/admin/vacancies-admin";
import { getVacancySettings } from "@/lib/vacancy-settings-db";
import { emailSender, emailServerHost } from "@/lib/email";

export const dynamic = "force-dynamic";

// Admin -> Вакансии (HR and admin): the job board, the HR mailbox and the state of the mail server.
export default async function AdminVacanciesPage() {
  return (
    <VacanciesAdmin
      initialSettings={await getVacancySettings()}
      mailServer={emailServerHost()}
      mailSender={emailSender()}
    />
  );
}
