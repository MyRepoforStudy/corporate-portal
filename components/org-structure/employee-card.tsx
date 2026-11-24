"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import type { EmployeeWithPosition } from "@/lib/org-tree";
import type { Dictionary, Locale } from "@/lib/i18n";
import { currentAbsence } from "@/lib/absence";
import { ClickablePhoto } from "@/components/ui/photo-lightbox";
import { EmployeeDetailModal } from "@/components/org-structure/employee-detail-modal";
import { ABSENCE_LOOK, absenceText } from "@/components/org-structure/absence-look";

export function EmployeeCard({
  employee,
  locale,
  dict,
  highlighted = false,
}: {
  employee: EmployeeWithPosition;
  locale: Locale;
  dict: Dictionary["orgStructure"]["employeeModal"];
  highlighted?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);

  // Away (vacation, sick leave, maternity leave): the card is tinted and carries a big faint icon.
  const absence = currentAbsence(employee);
  const look = absence ? ABSENCE_LOOK[absence.type] : null;
  const Watermark = look?.icon;
  const frame = `${highlighted ? "highlight-pulse border-brand-500 ring-2 ring-brand-500 ring-offset-2" : (look?.border ?? "border-gray-200")} ${look?.bg ?? "bg-white"}`;

  return (
    <>
      <button
        id={`org-employee-${employee.id}`}
        type="button"
        onClick={() => setIsOpen(true)}
        className={`relative flex w-full scroll-mt-6 gap-3 overflow-hidden rounded-lg border p-3 text-left text-sm transition hover:border-brand-300 hover:shadow-sm ${frame}`}
      >
        {Watermark && (
          <Watermark
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 -rotate-12 ${look.watermark}`}
          />
        )}
        <div className="relative shrink-0">
          <ClickablePhoto
            src={employee.photoUrl}
            size={80}
            isOpen={isPhotoOpen}
            onOpen={() => setIsPhotoOpen(true)}
            onClose={() => setIsPhotoOpen(false)}
            openLabel={dict.openPhoto}
            closeLabel={dict.close}
          />
        </div>
        <div className="relative min-w-0">
          <p className="truncate font-medium text-gray-900">{employee.fullName}</p>
          <p className="text-gray-600">{employee.position.title}</p>
          {absence && look && Watermark && (
            <span className={`mt-0.5 inline-flex items-start gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-snug ${look.badge}`}>
              <Watermark className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              {absenceText(absence, dict, locale)}
            </span>
          )}
          <div className="mt-1 space-y-0.5 text-gray-500">
            <p className="truncate">{employee.email}</p>
            {employee.phone && <p>{employee.phone}</p>}
            {employee.location && (
              <p className="flex items-center gap-1 truncate">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                {employee.location}
              </p>
            )}
          </div>
        </div>
      </button>

      {isOpen && (
        <EmployeeDetailModal
          employeeId={employee.id}
          fullName={employee.fullName}
          positionTitle={employee.position.title}
          photoUrl={employee.photoUrl}
          email={employee.email}
          phone={employee.phone}
          locale={locale}
          dict={dict}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
