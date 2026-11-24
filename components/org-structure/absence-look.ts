import { Baby, Cross, Palmtree, type LucideIcon } from "lucide-react";
import type { AbsenceKind, CurrentAbsence } from "@/lib/absence";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDateUntil } from "@/lib/i18n/format";

// How an employee who is away looks on the org-structure card and in the popup: a tinted card, a big faint icon in
// its background and a label. The class names are written out in full so Tailwind keeps them.
export interface AbsenceLook {
  icon: LucideIcon;
  /** Border of the whole card. */
  border: string;
  /** Background of the whole card. */
  bg: string;
  /** The small label under the position. */
  badge: string;
  /** The big icon in the background of the card. */
  watermark: string;
  /** Text color of the line in the popup. */
  text: string;
}

export const ABSENCE_LOOK: Record<AbsenceKind, AbsenceLook> = {
  VACATION: {
    icon: Palmtree,
    border: "border-amber-200 dark:border-amber-900/70",
    bg: "bg-amber-50 dark:bg-amber-950/40",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
    watermark: "text-amber-400/25 dark:text-amber-300/15",
    text: "text-amber-700 dark:text-amber-300",
  },
  // A pharmacy cross, green like a pharmacy sign (a red one would look like the Red Cross emblem).
  SICK_LEAVE: {
    icon: Cross,
    border: "border-emerald-200 dark:border-emerald-900/70",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
    watermark: "text-emerald-500/25 dark:text-emerald-300/15",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  MATERNITY: {
    icon: Baby,
    border: "border-violet-200 dark:border-violet-900/70",
    bg: "bg-violet-50 dark:bg-violet-950/40",
    badge: "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
    watermark: "text-violet-400/25 dark:text-violet-300/15",
    text: "text-violet-700 dark:text-violet-300",
  },
};

/** "В отпуске до 28 ноября" / "На больничном" / "В декрете до 1 марта 2027 г." (the year only when it is not this one). */
export function absenceText(
  absence: CurrentAbsence,
  dict: Dictionary["orgStructure"]["employeeModal"],
  locale: Locale,
  now: Date = new Date()
): string {
  const [plain, until] =
    absence.type === "SICK_LEAVE"
      ? [dict.onSickLeave, dict.onSickLeaveUntil]
      : absence.type === "MATERNITY"
        ? [dict.onMaternity, dict.onMaternityUntil]
        : [dict.onVacation, dict.onVacationUntil];
  if (!absence.until) return plain;
  const withYear = absence.until.getFullYear() !== now.getFullYear();
  return until.replace("{date}", formatDateUntil(absence.until, locale, withYear));
}
