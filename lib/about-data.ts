import { prisma } from "@/lib/prisma";
import { buildPublicTree, type AboutChapterView } from "@/lib/about";
import type { Locale } from "@/lib/i18n";

/** The «О нас» page: published chapters with their published sections, in `locale` (an empty translation falls
    back to Russian). */
export async function loadAboutChapters(locale: Locale): Promise<AboutChapterView[]> {
  const rows = await prisma.aboutSection.findMany({
    where: { isPublished: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
  return buildPublicTree(rows, locale);
}
