import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight, Download, ExternalLink, History, PencilLine } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n";
import { formatDateLong, formatFileSize } from "@/lib/i18n/format";
import { kbFileUrl } from "@/lib/kb";
import { loadKbContext, loadPage, loadSpaces } from "@/lib/kb-db";
import { localize } from "@/lib/i18n/content";
import { KbAccessBadge, KbDraftBadge, KbTree, treeItems } from "@/components/kb/kb-tree";
import { kbFileIcon } from "@/components/kb/file-icon";
import { RichText } from "@/components/about/rich-text";

export const dynamic = "force-dynamic";

// A page of the knowledge base. Someone who may not read it gets the same 404 as for a page that does not exist.
export default async function KbArticlePage({ params }: { params: { pageId: string } }) {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const dict = getDictionary(locale).kb;
  const ctx = await loadKbContext(session!, locale);
  const found = await loadPage(ctx, params.pageId);
  if (!found) notFound();
  const { space, rights } = found;
  // The title, the text and the name of the section in the reader's language where they are translated.
  const page = localize(found.page, ["title", "content"], locale);
  const section = localize(found.section, ["title"], locale);
  const spaceName = ctx.depts.get(space.departmentId)?.name ?? space.department.name;
  const spaces = await loadSpaces(ctx, { withPages: false });
  const attachments = page.files.filter((file) => !file.isImage);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
        <p className="text-sm text-gray-500">{dict.subtitle}</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <KbTree spaces={treeItems(spaces)} activeId={space.id} dict={dict} />

        <article className="min-w-0 rounded-lg border border-gray-200 bg-white p-6">
          <nav aria-label="breadcrumbs" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-gray-500">
            <Link href={`/kb/${space.id}`} className="hover:text-brand-700 hover:underline">
              {spaceName}
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span>{section.title}</span>
          </nav>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-2xl font-semibold leading-tight text-gray-900">{page.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <KbAccessBadge access={section.access} dict={dict} />
                {!page.isPublished && <KbDraftBadge dict={dict} />}
                <span>
                  {dict.updated.replace("{date}", formatDateLong(page.updatedAt, locale, true))}
                  {page.updatedBy && ` · ${page.updatedBy.displayName}`}
                </span>
              </div>
            </div>
            {rights.canEdit && (
              <div className="flex shrink-0 gap-2">
                <Link
                  href={`/kb/page/${page.id}/history`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  {dict.history}
                </Link>
                <Link
                  href={`/kb/page/${page.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
                >
                  <PencilLine className="h-4 w-4" aria-hidden="true" />
                  {dict.edit}
                </Link>
              </div>
            )}
          </div>

          {page.content.trim() && (
            <div className="mt-6 border-t border-gray-100 pt-5">
              <RichText text={page.content} />
            </div>
          )}

          {attachments.length > 0 && (
            <div className="mt-6 border-t border-gray-100 pt-5">
              <h3 className="mb-2 text-sm font-semibold text-gray-900">{dict.files}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {attachments.map((file) => {
                  const Icon = kbFileIcon(file.fileName);
                  const opens = file.mimeType === "application/pdf" || file.mimeType.startsWith("image/");
                  return (
                    <li key={file.id}>
                      <a
                        href={kbFileUrl(file.id)}
                        {...(opens ? { target: "_blank", rel: "noopener" } : { download: file.fileName })}
                        className="group flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 transition hover:border-brand-300 hover:bg-brand-50/40"
                      >
                        <Icon className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-gray-900" title={file.fileName}>
                            {file.fileName}
                          </span>
                          <span className="block text-xs text-gray-500">{formatFileSize(file.size, locale)}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-brand-700 dark:text-brand-300">
                          {opens ? (
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {opens ? dict.open : dict.download}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
