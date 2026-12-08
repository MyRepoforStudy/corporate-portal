import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocale, getDictionary } from "@/lib/i18n";
import { pickText } from "@/lib/i18n/content";
import { formatDateTimeAlmaty } from "@/lib/i18n/format";
import { loadKbContext, loadPage } from "@/lib/kb-db";
import { KbHistory } from "@/components/kb/kb-history";

export const dynamic = "force-dynamic";

// Every saved version of a page, for its editors and managers.
export default async function KbHistoryPage({ params }: { params: { pageId: string } }) {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const dict = getDictionary(locale);
  const ctx = await loadKbContext(session!, locale);
  const found = await loadPage(ctx, params.pageId);
  if (!found || !found.rights.canEdit) notFound();
  const { page, space } = found;
  const versions = await prisma.kbPageVersion.findMany({
    where: { pageId: page.id },
    orderBy: { createdAt: "desc" },
    include: { author: { select: { displayName: true } } },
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
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.kbEditor.historyTitle}</h1>
        <p className="text-sm text-gray-500">{dict.kbEditor.historyHint}</p>
      </div>
      <KbHistory
        pageId={page.id}
        versions={versions.map((version) => ({
          id: version.id,
          title: pickText(version.translations, "title", version.title, locale),
          content: pickText(version.translations, "content", version.content, locale),
          author: version.author?.displayName ?? null,
          when: formatDateTimeAlmaty(version.createdAt, locale),
        }))}
      />
    </div>
  );
}
