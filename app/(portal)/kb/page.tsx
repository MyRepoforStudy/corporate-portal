import Link from "next/link";
import { getServerSession } from "next-auth";
import { FileText, Library } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n";
import { formatCount, formatDateLong } from "@/lib/i18n/format";
import { departmentIcon } from "@/lib/department-icons";
import { loadKbContext, loadSpaces } from "@/lib/kb-db";
import { KbTree, treeItems } from "@/components/kb/kb-tree";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

// "База знаний": the spaces of the departments on the left; here the viewer's own ones and what changed lately -
// only what this viewer may read (lib/kb-access.ts).
export default async function KnowledgeBasePage() {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const dict = getDictionary(locale).kb;
  const ctx = await loadKbContext(session!, locale);
  const spaces = await loadSpaces(ctx);

  const mine = spaces.filter((space) => space.isOwn || space.rights.canEdit);
  const recent = spaces
    .flatMap((space) =>
      space.sections.flatMap((section) =>
        section.pages
          .filter((page) => page.isPublished)
          .map((page) => ({ ...page, spaceName: space.name, sectionTitle: section.title }))
      )
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
        <p className="text-sm text-gray-500">{dict.subtitle}</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <KbTree spaces={treeItems(spaces)} activeId={null} dict={dict} />

        <div className="min-w-0 space-y-6">
          {mine.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold text-gray-900">{dict.mySpaces}</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {mine.map((space) => {
                  const Icon = departmentIcon({ name: space.name, icon: space.icon });
                  return (
                    <Link
                      key={space.id}
                      href={`/kb/${space.id}`}
                      className="group flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-sm"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/50">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-gray-900 group-hover:text-brand-700">
                          {space.name}
                        </span>
                        <span className="block text-xs text-gray-500">{formatCount(space.visiblePages, dict.pages, locale)}</span>
                        {space.description && (
                          <span className="mt-1 line-clamp-2 block text-xs text-gray-500">{space.description}</span>
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-lg border border-gray-200 bg-white">
            <h2 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">{dict.recent}</h2>
            {spaces.length === 0 ? (
              <EmptyState icon={Library} text={dict.noSpaces} />
            ) : recent.length === 0 ? (
              <EmptyState icon={FileText} text={dict.noRecent} />
            ) : (
              <ul className="divide-y divide-gray-100">
                {recent.map((page) => (
                  <li key={page.id}>
                    <Link href={`/kb/page/${page.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-gray-900">{page.title}</span>
                        <span className="block truncate text-xs text-gray-500">
                          {page.spaceName} · {page.sectionTitle}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-gray-400">{formatDateLong(page.updatedAt, locale)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
