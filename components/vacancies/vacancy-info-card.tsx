import {
  BriefcaseMedical,
  Building2,
  CalendarCheck,
  Clock,
  Coffee,
  Dumbbell,
  Gift,
  GraduationCap,
  HeartHandshake,
  Languages,
  Laptop,
  MapPin,
  Sparkles,
  Star,
  Trophy,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import type { VacancyInfo, VacancyInfoIcon } from "@/lib/vacancy-info-types";

export const VACANCY_INFO_ICON_COMPONENTS: Record<VacancyInfoIcon, LucideIcon> = {
  "map-pin": MapPin,
  building: Building2,
  clock: Clock,
  calendar: CalendarCheck,
  dumbbell: Dumbbell,
  languages: Languages,
  gift: Gift,
  trophy: Trophy,
  medical: BriefcaseMedical,
  graduation: GraduationCap,
  heart: HeartHandshake,
  coffee: Coffee,
  laptop: Laptop,
  wallet: Wallet,
  star: Star,
  sparkles: Sparkles,
};

export function VacancyInfoIconBadge({ icon }: { icon: VacancyInfoIcon }) {
  const Icon = VACANCY_INFO_ICON_COMPONENTS[icon] ?? Star;
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-900"
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}

/** "Офис:" - the colon is added here, so one typed by HR is not doubled. */
const titleText = (title: string) => title.replace(/[:：]\s*$/, "");

/**
 * «Работа в БНК» on the vacancies page: the intro and the groups of conditions (Admin -> Вакансии), laid out like
 * the bank's vacancy poster: group titles as red labels, a red icon and "Офис: г. Алматы..." per line.
 * Also the preview in the admin form, so both look the same. The labels and lines rise in turn (data-appear).
 */
export function VacancyInfoCard({ info, title }: { info: VacancyInfo; title: string }) {
  let turn = 0;
  const appear = () => ({ "data-appear": "", style: { "--reveal-i": turn++ } as CSSProperties });
  return (
    <aside
      aria-labelledby="vacancy-info-title"
      className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
    >
      <div className="border-b border-gray-100 bg-gradient-to-br from-brand-50 to-white px-5 py-4 dark:from-brand-950/50 dark:to-transparent">
        <h2 id="vacancy-info-title" className="text-base font-semibold text-gray-900">
          {title}
        </h2>
        {info.intro && <p className="mt-1 whitespace-pre-line text-sm text-gray-600">{info.intro}</p>}
      </div>
      <div className="space-y-5 px-5 py-4">
        {info.groups.map((group, index) => (
          <section key={index}>
            <h3 {...appear()} className="inline-block rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white">
              {group.title}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {group.items.map((item, itemIndex) => {
                const Icon = VACANCY_INFO_ICON_COMPONENTS[item.icon] ?? Star;
                return (
                  <li key={itemIndex} {...appear()} className="flex gap-2.5 text-sm">
                    <Icon
                      className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-600 dark:text-brand-400"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <p className="min-w-0 whitespace-pre-line text-gray-600">
                      <span className="font-semibold text-gray-900">{titleText(item.title)}:</span> {item.text}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
