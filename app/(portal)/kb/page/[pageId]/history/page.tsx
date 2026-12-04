import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadKbContext, loadPage } from "@/lib/kb-db";
import { KbHistory } from "@/components/kb/kb-history";

export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Asia/Almaty",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// Every saved version of a page, for its editors and managers.
export default async function KbHistoryPage({ params }: { params: { pageId: string } }) {
  const session = await getServerSession(authOptions);
  const ctx = await loadKbContext(session!);
  const found = await loadPage(ctx, params.pageId);
  if (!found || !found.rights.canEdit) notFound();
  const { page, space } = found;
  const versions = await prisma.kbPageVersion.findMany({
    where: { pageId: page.id },
    orderBy: { createdAt: "desc" },
    include: { author: { select: { displayName: true } } },
  });

  return (
    <div className="space-y-4">
      <nav aria-label="breadcrumbs" className="flex flex-wrap items-center gap-1 text-xs text-gray-500">
        <Link href="/kb" className="hover:text-brand-700 hover:underline">
          База знаний
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <Link href={`/kb/${space.id}`} className="hover:text-brand-700 hover:underline">
          {space.department.name}
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <Link href={`/kb/page/${page.id}`} className="hover:text-brand-700 hover:underline">
          {page.title}
        </Link>
      </nav>
      <div>
        <h1 className="text-xl font-semibold text-gray-900">История изменений</h1>
        <p className="text-sm text-gray-500">
          Каждое сохранение названия или текста. «Восстановить» возвращает старый текст, а текущий остаётся в истории.
          Файлы в истории не хранятся.
        </p>
      </div>
      <KbHistory
        pageId={page.id}
        versions={versions.map((version) => ({
          id: version.id,
          title: version.title,
          content: version.content,
          author: version.author?.displayName ?? null,
          when: WHEN.format(version.createdAt),
        }))}
      />
    </div>
  );
}
