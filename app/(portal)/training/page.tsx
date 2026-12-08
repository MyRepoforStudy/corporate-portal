import { getLocale, getDictionary } from "@/lib/i18n";
import { localize } from "@/lib/i18n/content";
import { getPublishedTraining } from "@/lib/training-db";
import { isNewMaterial } from "@/lib/training";
import { TrainingLibrary } from "@/components/training/training-library";

export const dynamic = "force-dynamic";

// "Обучение": the materials HR published in Admin -> Обучение, for every signed-in employee. Drafts and sections
// without published materials are not shown. Titles and texts are in the reader's language where HR translated them.
export default async function TrainingPage() {
  const locale = getLocale();
  const dict = getDictionary(locale);
  const sections = await getPublishedTraining();
  const now = new Date();

  return (
    <TrainingLibrary
      sections={sections.map((row) => {
        const section = localize(row, ["title", "description"], locale);
        return {
          id: section.id,
          title: section.title,
          description: section.description,
          materials: section.materials.map((materialRow) => {
            const material = localize(materialRow, ["title", "content"], locale);
            return {
              id: material.id,
              title: material.title,
              content: material.content,
              fileUrl: material.fileUrl,
              fileName: material.fileName,
              fileSize: material.fileSize,
              linkUrl: material.linkUrl,
              isNew: isNewMaterial(material.createdAt, now),
            };
          }),
        };
      })}
      locale={locale}
      dict={dict.training}
    />
  );
}
