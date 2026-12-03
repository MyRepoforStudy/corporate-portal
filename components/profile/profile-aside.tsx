"use client";

import Link from "next/link";
import { Award, Check, IdCard, ListChecks, Users } from "lucide-react";
import type { EmployeeWithPosition } from "@/lib/org-tree";
import type { ProfileTeam, TeamPerson } from "@/lib/profile-team";
import type { Dictionary, Locale } from "@/lib/i18n";
import { EmployeeCard } from "@/components/org-structure/employee-card";

export interface CompletenessItem {
  key: string;
  label: string;
  done: boolean;
  /** Takes the person to the field; none = HR fills it in. */
  onAdd?: () => void;
}

const card = "rounded-lg border border-gray-200 bg-white p-4";
const heading = "mb-3 flex items-center gap-2 text-sm font-medium text-gray-900";
const icon = "h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400";
const link = "text-sm text-brand-700 hover:underline dark:text-brand-300";

function Avatar({ person, size }: { person: TeamPerson; size: number }) {
  return person.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={person.photoUrl}
      alt=""
      className="shrink-0 rounded-full border-2 border-white object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-gray-100 text-xs font-medium text-gray-500"
      style={{ width: size, height: size }}
    >
      {person.fullName.charAt(0)}
    </span>
  );
}

const orgLink = (person: { id: string; departmentId: string }) =>
  `/org-structure/${person.departmentId}?highlight=${person.id}`;

/**
 * The right column of the profile: the person's card as colleagues see it on the org chart (it follows the form
 * as they type), how complete the profile is, their manager and team, and how long they have been in the bank.
 */
export function ProfileAside({
  preview,
  completeness,
  team,
  tenure,
  locale,
  dict,
  orgDict,
}: {
  preview: EmployeeWithPosition;
  completeness: CompletenessItem[];
  team: ProfileTeam | null;
  tenure: { text: string; since: string } | null;
  locale: Locale;
  dict: Dictionary["profile"];
  orgDict: Dictionary["orgStructure"]["employeeModal"];
}) {
  const percent = Math.round((completeness.filter((item) => item.done).length / completeness.length) * 100);
  const hidden = team ? team.total - team.colleagues.length : 0;

  return (
    <aside className="min-w-0 max-w-2xl space-y-4">
      <section className={card}>
        <h2 className={heading}>
          <IdCard className={icon} aria-hidden="true" />
          {dict.previewTitle}
        </h2>
        <EmployeeCard employee={preview} locale={locale} dict={orgDict} />
        <Link href={orgLink(preview)} className={`mt-3 inline-block ${link}`}>
          {dict.showInOrgChart} →
        </Link>
      </section>

      <section className={card}>
        <h2 className={heading}>
          <ListChecks className={icon} aria-hidden="true" />
          {dict.completenessTitle.replace("{percent}", String(percent))}
        </h2>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-gray-100"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={dict.completenessTitle.replace("{percent}", String(percent))}
        >
          <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
          {completeness.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center gap-x-1.5">
              {item.done ? (
                <Check className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
              ) : (
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-gray-300" aria-hidden="true" />
              )}
              <span className={item.done ? "text-gray-700" : "text-gray-500"}>{item.label}</span>
              {!item.done &&
                (item.onAdd ? (
                  <button type="button" onClick={item.onAdd} className="text-xs text-brand-700 hover:underline dark:text-brand-300">
                    {dict.completeAdd}
                  </button>
                ) : (
                  <span className="text-xs text-gray-400">{dict.completeByHr}</span>
                ))}
            </li>
          ))}
        </ul>
      </section>

      {team && (
        <section className={card}>
          <h2 className={heading}>
            <Users className={icon} aria-hidden="true" />
            {dict.teamTitle}
          </h2>
          {team.manager && (
            <div className="mb-3">
              <p className="mb-1 text-xs text-gray-500">{dict.teamManager}</p>
              <Link href={orgLink(team.manager)} className="group flex items-center gap-2.5">
                <Avatar person={team.manager} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-gray-900 group-hover:text-brand-700 dark:group-hover:text-brand-300">
                    {team.manager.fullName}
                  </span>
                  <span className="block truncate text-xs text-gray-500">{team.manager.positionTitle}</span>
                </span>
              </Link>
            </div>
          )}
          <p className="mb-1.5 text-xs text-gray-500">
            {dict.teamColleagues}
            {team.total > 0 && ` · ${team.total}`}
          </p>
          {team.total === 0 ? (
            <p className="text-sm text-gray-500">{dict.teamEmpty}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-y-2">
              <div className="flex items-center">
                {team.colleagues.map((person, i) => (
                  <Link
                    key={person.id}
                    href={orgLink(person)}
                    title={`${person.fullName} — ${person.positionTitle}`}
                    aria-label={person.fullName}
                    className={`transition hover:z-10 hover:-translate-y-0.5 ${i > 0 ? "-ml-2" : ""}`}
                  >
                    <Avatar person={person} size={36} />
                  </Link>
                ))}
                {hidden > 0 && (
                  <span className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-gray-100 text-xs text-gray-600">
                    +{hidden}
                  </span>
                )}
              </div>
              <Link href={`/org-structure/${team.departmentId}`} className={`ml-3 ${link}`}>
                {dict.teamAll} →
              </Link>
            </div>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className={heading}>
          <Award className={icon} aria-hidden="true" />
          {dict.tenureTitle}
        </h2>
        {tenure ? (
          <>
            <p className="text-2xl font-semibold text-gray-900">{tenure.text}</p>
            <p className="mt-0.5 text-sm text-gray-500">{tenure.since}</p>
          </>
        ) : (
          <p className="text-sm text-gray-500">{dict.tenureUnknown}</p>
        )}
      </section>
    </aside>
  );
}
