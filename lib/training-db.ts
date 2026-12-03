import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { removeUploadedFile } from "@/lib/upload";

/** /training: the sections that have published materials, with only those materials, in the order HR set. */
export async function getPublishedTraining() {
  const sections = await prisma.trainingSection.findMany({
    orderBy: [{ order: "asc" }, { title: "asc" }],
    include: {
      materials: { where: { isPublished: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
    },
  });
  return sections.filter((section) => section.materials.length > 0);
}

/** A material is saved only into a section that still exists (it may have been deleted in another tab). */
export async function requireTrainingSection(id: string): Promise<void> {
  const section = await prisma.trainingSection.findUnique({ where: { id }, select: { id: true } });
  if (!section) throw new ApiError(400, "Раздел не найден — обновите страницу");
}

/**
 * The file of a deleted material, or the one a material no longer has, is deleted from the disk once no other
 * material points to it: a 50 MB presentation should not stay behind, and a removed file should not stay reachable.
 */
export async function removeTrainingFileIfUnused(fileUrl: string | null): Promise<void> {
  if (!fileUrl) return;
  const stillUsed = await prisma.trainingMaterial.count({ where: { fileUrl } });
  if (stillUsed === 0) await removeUploadedFile(fileUrl);
}
