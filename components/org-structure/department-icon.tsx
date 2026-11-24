import { departmentIcon } from "@/lib/department-icons";

/** The icon of a department (chosen in Admin -> Отделы, or picked from the name) on a soft brand-red tile. */
export function DepartmentIcon({
  department,
  size,
}: {
  department: { name: string; icon?: string | null };
  size: number;
}) {
  const Icon = departmentIcon(department);
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-900"
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
    </span>
  );
}
