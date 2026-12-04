import Link from "next/link";
import { Globe, Lock, Users } from "lucide-react";
import { departmentIcon } from "@/lib/department-icons";
import type { KbAccessLevel } from "@/lib/kb";
import type { Dictionary } from "@/lib/i18n";

export interface KbTreeItem {
  id: string;
  name: string;
  icon: string | null;
  depth: number;
  visiblePages: number;
  isOwn: boolean;
  canEdit: boolean;
}

/** The spaces on the left of every knowledge-base screen, nested like the org chart. */
export function KbTree({
  spaces,
  activeId,
  dict,
}: {
  spaces: KbTreeItem[];
  activeId: string | null;
  dict: Dictionary["kb"];
}) {
  return (
    <nav aria-label={dict.spaces} className="rounded-lg border border-gray-200 bg-white p-2">
      <Link
        href="/kb"
        className={`mb-1 block rounded-md px-2.5 py-2 text-sm font-medium ${
          activeId === null ? "bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300" : "text-gray-900 hover:bg-gray-50"
        }`}
      >
        {dict.title}
      </Link>
      <p className="px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-wide text-gray-400">{dict.spaces}</p>
      {spaces.length === 0 ? (
        <p className="px-2.5 py-2 text-xs text-gray-500">{dict.noSpaces}</p>
      ) : (
        <ul className="space-y-0.5">
          {spaces.map((space) => {
            const Icon = departmentIcon({ name: space.name, icon: space.icon });
            const active = space.id === activeId;
            return (
              <li key={space.id}>
                <Link
                  href={`/kb/${space.id}`}
                  aria-current={active ? "page" : undefined}
                  style={{ paddingLeft: `${0.625 + space.depth * 0.875}rem` }}
                  className={`flex items-start gap-2 rounded-md py-1.5 pr-2 text-sm leading-snug transition-colors ${
                    active
                      ? "bg-brand-50 font-medium text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                      : space.visiblePages > 0 || space.canEdit
                        ? "text-gray-700 hover:bg-gray-50"
                        : "text-gray-400 hover:bg-gray-50"
                  }`}
                >
                  <Icon className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                  {/* Department names are long: they wrap onto a second line instead of being cut off. */}
                  <span className="line-clamp-2 min-w-0 flex-1 break-words" title={space.name}>
                    {space.name}
                  </span>
                  {space.isOwn && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />}
                  {space.visiblePages > 0 && (
                    <span className="shrink-0 text-xs tabular-nums text-gray-400">{space.visiblePages}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

const BADGE: Record<KbAccessLevel, { icon: typeof Globe; className: string }> = {
  ALL: { icon: Globe, className: "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" },
  DEPARTMENT: { icon: Users, className: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  SELECTED: { icon: Lock, className: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};

/** Who reads the section: «Весь банк», «Подразделение», «Выбранные». */
export function KbAccessBadge({ access, dict }: { access: KbAccessLevel; dict: Dictionary["kb"] }) {
  const { icon: Icon, className } = BADGE[access];
  return (
    <span
      title={dict.accessHint[access]}
      data-access={access}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {dict.access[access]}
    </span>
  );
}

export function KbDraftBadge({ dict }: { dict: Dictionary["kb"] }) {
  return (
    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
      {dict.draft}
    </span>
  );
}

/** A KbSpaceView reduced to what the tree needs (the pages and the rights stay on the server). */
export function treeItems(
  spaces: { id: string; name: string; icon: string | null; depth: number; visiblePages: number; isOwn: boolean; rights: { canEdit: boolean } }[]
): KbTreeItem[] {
  return spaces.map((space) => ({
    id: space.id,
    name: space.name,
    icon: space.icon,
    depth: space.depth,
    visiblePages: space.visiblePages,
    isOwn: space.isOwn,
    canEdit: space.rights.canEdit,
  }));
}
