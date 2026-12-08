import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocale, getDictionary } from "@/lib/i18n";
import { pickText, readTranslations } from "@/lib/i18n/content";
import { loadKbContext, loadPage } from "@/lib/kb-db";
import { KbPageEditor } from "@/components/kb/kb-page-editor";

export const dynamic = "force-dynamic";

// The editor of a page: only for the editors and managers of its space (others get a 404, as for any page they
// may not open). The editor gets the Russian title and text with their translations; the names around are in the
// reader's language.
export default async function KbEditPage({ params }: { params: { pageId: string } }) {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const dict = getDictionary(locale);
  const ctx = await loadKbContext(session!, locale);
  const found = await loadPage(ctx, params.pageId);
  if (!found || !found.rights.canEdit) notFound();
  const { page, space } = found;
  const sections = await prisma.kbSection.findMany({
    where: { spaceId: space.id },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: { id: true, title: true, translations: true },
  });
  const spaceName = ctx.depts.get(space.departmentId)?.name ?? space.department.name;

  return (
    <div className="space-y-4">
      <nav aria-label="breadcrumbs" className="flex flex-wrap items-center gap-1 text-xs text-gray-500">
        <Link href="/kb" className="hover:text-brand-700 hover:underline">
          {dict.kb.title}
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <Link href={`/kb/${space.id}`} className="hover:text-brand-700 hover:underline">
          {spaceName}
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <Link href={`/kb/page/${page.id}`} className="hover:text-brand-700 hover:underline">
          {pickText(page.translations, "title", page.title, locale)}
        </Link>
      </nav>
      <h1 className="text-xl font-semibold text-gray-900">{dict.kbEditor.editTitle}</h1>
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <KbPageEditor
          page={{
            id: page.id,
            title: page.title,
            content: page.content,
            translations: readTranslations(page.translations),
            sectionId: page.sectionId,
            isPublished: page.isPublished,
            order: page.order,
          }}
          sections={sections.map((section) => ({
            id: section.id,
            title: pickText(section.translations, "title", section.title, locale),
          }))}
          spaceId={space.id}
          initialFiles={page.files
            .filter((file) => !file.isImage)
            .map((file) => ({ id: file.id, fileName: file.fileName, size: file.size }))}
        />
      </div>
    </div>
  );
}
