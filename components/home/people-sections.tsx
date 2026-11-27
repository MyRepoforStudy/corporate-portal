import type { ReactNode } from "react";
import { Award, Cake, PartyPopper, type LucideIcon } from "lucide-react";
import type { UpcomingBirthday } from "@/lib/birthdays";
import type { Dictionary, Locale } from "@/lib/i18n";
import { BirthdaysCarousel } from "@/components/home/birthdays-carousel";
import { NewHiresCarousel, type NewHire } from "@/components/home/new-hires-carousel";
import { AppointmentsCarousel, type HomeAppointment } from "@/components/home/appointments-carousel";

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h3 className="mb-3 flex items-center gap-2 font-medium text-gray-900">
        <Icon className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Whether PeopleSections has anything to show (the page leaves out the whole block otherwise). */
export function hasPeopleSections(lists: { hires: unknown[]; birthdays: unknown[]; appointments: unknown[] }) {
  return lists.hires.length > 0 || lists.birthdays.length > 0 || lists.appointments.length > 0;
}

/**
 * The people of the home page in three sections, one under another: "Добро пожаловать в команду" (new employees),
 * "Поздравляем с Днём рождения" (birthdays) and "Кадровые назначения". A section with nobody to show is left out.
 */
export function PeopleSections({
  hires,
  birthdays,
  appointments,
  locale,
  dict,
  employeeModalDict,
  common,
}: {
  hires: NewHire[];
  birthdays: UpcomingBirthday[];
  appointments: HomeAppointment[];
  locale: Locale;
  dict: Dictionary["home"];
  employeeModalDict: Dictionary["orgStructure"]["employeeModal"];
  common: Dictionary["common"];
}) {
  return (
    <div className="space-y-4">
      {hires.length > 0 && (
        <Section icon={PartyPopper} title={dict.sections.welcome}>
          <NewHiresCarousel
            employees={hires}
            locale={locale}
            dict={dict.newHires}
            employeeModalDict={employeeModalDict}
            common={common}
          />
        </Section>
      )}
      {birthdays.length > 0 && (
        <Section icon={Cake} title={dict.sections.birthdays}>
          <BirthdaysCarousel
            birthdays={birthdays}
            locale={locale}
            dict={dict.birthdays}
            employeeModalDict={employeeModalDict}
            common={common}
          />
        </Section>
      )}
      {appointments.length > 0 && (
        <Section icon={Award} title={dict.sections.appointments}>
          <AppointmentsCarousel
            appointments={appointments}
            locale={locale}
            dict={dict.appointments}
            employeeModalDict={employeeModalDict}
            common={common}
          />
        </Section>
      )}
    </div>
  );
}
