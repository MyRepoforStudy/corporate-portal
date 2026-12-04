import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadKbContext, loadPage } from "@/lib/kb-db";
import { KbPageEditor } from "@/components/kb/kb-page-editor";

export const dynamic = "force-dynamic";

// The editor of a page: only for the editors and managers of its space (others get a 404, as for any page they
// may not open).
export default async function KbEditPage({ params }: { params: { pageId: string } }) {
  const session = await getServerSession(authOptions);
  const ctx = await loadKbContext(session!);
  const found = await loadPage(ctx, params.pageId);
  if (!found || !found.rights.canEdit) notFound();
  const { page, space } = found;
  const sections = await prisma.kbSection.findMany({
    where: { spaceId: space.id },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: { id: true, title: true },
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
      <h1 className="text-xl font-semibold text-gray-900">Редактирование страницы</h1>
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <KbPageEditor
          page={{
            id: page.id,
            title: page.title,
            content: page.content,
            sectionId: page.sectionId,
            isPublished: page.isPublished,
            order: page.order,
          }}
          sections={sections}
          spaceId={space.id}
          initialFiles={page.files
            .filter((file) => !file.isImage)
            .map((file) => ({ id: file.id, fileName: file.fileName, size: file.size }))}
        />
      </div>
    </div>
  );
}
