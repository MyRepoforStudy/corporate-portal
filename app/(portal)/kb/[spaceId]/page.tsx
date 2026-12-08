import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { FileText, FolderOpen } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n";
import { formatDateLong } from "@/lib/i18n/format";
import { departmentIcon } from "@/lib/department-icons";
import { departmentPath, employeeNames, loadKbContext, loadSpaces, userNames } from "@/lib/kb-db";
import { KbAccessBadge, KbDraftBadge, KbTree, treeItems } from "@/components/kb/kb-tree";
import { KbSectionActions, KbSpaceTools } from "@/components/kb/kb-space-tools";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

// One space: its sections with the pages this viewer may read. Editors and managers also get the buttons to add and
// change sections and pages (and see the drafts); managers and the administrator name the editors.
export default async function KbSpacePage({ params }: { params: { spaceId: string } }) {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const fullDict = getDictionary(locale);
  const dict = fullDict.kb;
  const ctx = await loadKbContext(session!, locale);
  const spaces = await loadSpaces(ctx);
  const space = spaces.find((item) => item.id === params.spaceId);
  if (!space) notFound();

  const { rights } = space;
  const managers = await employeeNames(space.managerEmployeeIds);
  const path = departmentPath(ctx.depts, space.departmentId).slice(0, -1);
  const Icon = departmentIcon({ name: space.name, icon: space.icon });

  // What the editing windows need: every department with its path, the names of the people sections are open to.
  const departments = rights.canEdit
    ? [...ctx.depts.values()]
        .map((department) => ({ id: department.id, path: departmentPath(ctx.depts, department.id).join(" › ") }))
        .sort((a, b) => a.path.localeCompare(b.path))
    : [];
  const allowedNames = rights.canEdit
    ? await userNames([...new Set(space.sections.flatMap((section) => section.allowedUserIds))])
    : new Map<string, string>();
  const nextOrder = space.sections.reduce((max, section) => Math.max(max, section.order + 1), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
        <p className="text-sm text-gray-500">{dict.subtitle}</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <KbTree spaces={treeItems(spaces)} activeId={space.id} dict={dict} />

        <div className="min-w-0 space-y-4">
          <header className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/50">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                {path.length > 0 && <p className="truncate text-xs text-gray-400">{path.join(" › ")}</p>}
                <h2 className="text-lg font-semibold text-gray-900">{space.name}</h2>
                {space.description && <p className="mt-1 text-sm text-gray-600">{space.description}</p>}
                <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500">
                  {space.managerEmployeeIds.length > 0 && (
                    <div className="flex gap-1">
                      <dt>{dict.managers}:</dt>
                      <dd className="text-gray-700">
                        {space.managerEmployeeIds.map((id) => managers.get(id) ?? "—").join(", ")}
                      </dd>
                    </div>
                  )}
                  {space.editors.length > 0 && (
                    <div className="flex gap-1">
                      <dt>{dict.editors}:</dt>
                      <dd className="text-gray-700">{space.editors.map((editor) => editor.name).join(", ")}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
            {(rights.canEdit || rights.canManageEditors) && (
              <div className="mt-4 border-t border-gray-100 pt-4">
                <KbSpaceTools
                  spaceId={space.id}
                  spaceName={space.name}
                  description={space.source?.description ?? null}
                  descriptionTranslations={space.source?.translations ?? {}}
                  canEdit={rights.canEdit}
                  canManageEditors={rights.canManageEditors}
                  editors={space.editors.map((editor) => ({ id: editor.userId, name: editor.name }))}
                  departments={departments}
                  nextOrder={nextOrder}
                />
              </div>
            )}
          </header>

          {space.sections.length === 0 ? (
            <div className="rounded-lg border border-gray-200 bg-white">
              <EmptyState icon={FolderOpen} text={dict.emptySpace} />
            </div>
          ) : (
            space.sections.map((section) => (
              <section key={section.id} data-section={section.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900">{section.title}</h3>
                      <KbAccessBadge access={section.access} dict={dict} />
                    </div>
                    {section.description && <p className="mt-0.5 text-xs text-gray-500">{section.description}</p>}
                  </div>
                  {rights.canEdit && section.source && (
                    <KbSectionActions
                      spaceId={space.id}
                      spaceName={space.name}
                      departments={departments}
                      section={{
                        id: section.id,
                        title: section.source.title,
                        description: section.source.description ?? "",
                        translations: section.source.translations,
                        order: section.order,
                        access: section.access,
                        departmentIds: section.allowedDepartmentIds,
                        users: section.allowedUserIds.map((id) => ({
                          id,
                          name: allowedNames.get(id) ?? fullDict.kbEditor.deletedUser,
                        })),
                        pagesCount: section.pages.length,
                      }}
                    />
                  )}
                </div>
                {section.pages.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-gray-500">{dict.emptySection}</p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {section.pages.map((page) => (
                      <li key={page.id}>
                        <Link href={`/kb/page/${page.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50">
                          <FileText className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{page.title}</span>
                          {!page.isPublished && <KbDraftBadge dict={dict} />}
                          <span className="shrink-0 text-xs text-gray-400">{formatDateLong(page.updatedAt, locale)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
