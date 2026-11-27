"use client";

import { useState } from "react";
import type { Employee, Position } from "@prisma/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDateLong } from "@/lib/i18n/format";
import { calendarDay } from "@/lib/appointments";
import { EmployeeDetailModal } from "@/components/org-structure/employee-detail-modal";
import { CarouselPager, useCarousel } from "@/components/home/carousel";

export interface HomeAppointment {
  id: string;
  positionTitle: string;
  departmentName: string | null;
  appointedAt: Date | string;
  note: string | null;
  employee: Employee & { position: Position };
}

/** One appointment at a time (it moves on by itself). The "Кадровые назначения" section of the home page. */
export function AppointmentsCarousel({
  appointments,
  locale,
  dict,
  employeeModalDict,
  common,
}: {
  appointments: HomeAppointment[];
  locale: Locale;
  dict: Dictionary["home"]["appointments"];
  employeeModalDict: Dictionary["orgStructure"]["employeeModal"];
  common: Dictionary["common"];
}) {
  const { active, select, next, prev } = useCarousel(appointments.length);
  const [detailTarget, setDetailTarget] = useState<HomeAppointment | null>(null);

  if (appointments.length === 0) return null;
  const current = appointments[active];
  const day = calendarDay(current.appointedAt);
  const since = dict.since.replace("{date}", formatDateLong(day, locale, day.getFullYear() !== new Date().getFullYear()));

  return (
    <>
      <button
        key={current.id}
        type="button"
        onClick={() => setDetailTarget(current)}
        className="slide-enter flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-gray-50"
      >
        {current.employee.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.employee.photoUrl}
            alt=""
            className="h-16 w-16 shrink-0 rounded-full border border-gray-200 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg font-medium text-gray-500">
            {current.employee.fullName.charAt(0)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-gray-900">{current.employee.fullName}</p>
          <p className="text-xs font-medium text-brand-700 dark:text-brand-300">{current.positionTitle}</p>
          <p className="truncate text-xs text-gray-500">
            {[current.departmentName, since].filter(Boolean).join(" · ")}
          </p>
          {current.note && <p className="mt-0.5 line-clamp-2 text-xs italic text-gray-500">{current.note}</p>}
        </div>
      </button>

      {appointments.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <CarouselPager
            count={appointments.length}
            active={active}
            onSelect={select}
            onPrev={prev}
            onNext={next}
            prevLabel={common.prev}
            nextLabel={common.next}
            dotLabel={(i) => appointments[i].employee.fullName}
          />
        </div>
      )}

      {detailTarget && (
        <EmployeeDetailModal
          employeeId={detailTarget.employee.id}
          fullName={detailTarget.employee.fullName}
          positionTitle={detailTarget.employee.position.title}
          photoUrl={detailTarget.employee.photoUrl}
          email={detailTarget.employee.email}
          phone={detailTarget.employee.phone}
          locale={locale}
          dict={employeeModalDict}
          onClose={() => setDetailTarget(null)}
        />
      )}
    </>
  );
}
