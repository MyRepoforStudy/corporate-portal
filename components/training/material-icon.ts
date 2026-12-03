import { BookOpen, FileSpreadsheet, FileText, Link2, Presentation, type LucideIcon } from "lucide-react";
import { fileExtension } from "@/lib/training";

/** The picture of a training material: by the kind of its file, else a link, else a text. */
export function materialIcon(material: { fileName: string | null; linkUrl: string | null }): LucideIcon {
  if (material.fileName) {
    const extension = fileExtension(material.fileName);
    if (extension === "xls" || extension === "xlsx") return FileSpreadsheet;
    if (extension === "ppt" || extension === "pptx") return Presentation;
    return FileText;
  }
  return material.linkUrl ? Link2 : BookOpen;
}
