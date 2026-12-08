import { departmentIconKey } from "@/lib/department-icons";
import { pickLines, readTranslations } from "@/lib/i18n/content";
import type { Locale } from "@/lib/i18n";

type DepartmentLike = {
  name: string;
  icon?: string | null;
  translations?: unknown;
  description?: string | null;
  location?: string | null;
  directions?: string[];
};

/**
 * A department for display in the reader's language: the name and, when the row has them, the side panel texts
 * (description, location, directions). The automatic icon is picked from the Russian name first - it looks for
 * Russian words (lib/department-icons.ts) - so a department keeps the same icon in every language.
 */
export function localizeDepartment<T extends DepartmentLike>(department: T, locale: Locale): T {
  if (locale === "ru") return department;
  const copy: T = { ...department, icon: departmentIconKey(department) };
  const own = readTranslations(department.translations)[locale];
  if (!own) return copy;
  if (own.name) copy.name = own.name;
  if (own.description && department.description !== undefined) copy.description = own.description;
  if (own.location && department.location !== undefined) copy.location = own.location;
  if (department.directions !== undefined) {
    copy.directions = pickLines(department.translations, "directions", department.directions, locale);
  }
  return copy;
}
