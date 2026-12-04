import { FileArchive, FileImage, FileSpreadsheet, FileText, Network, Presentation, type LucideIcon } from "lucide-react";
import { kbExtension } from "@/lib/kb";

/** The picture of a page's file by its kind. */
export function kbFileIcon(fileName: string): LucideIcon {
  const extension = kbExtension(fileName);
  if (["xls", "xlsx", "csv", "ods"].includes(extension)) return FileSpreadsheet;
  if (["ppt", "pptx", "odp"].includes(extension)) return Presentation;
  if (["zip", "7z", "rar"].includes(extension)) return FileArchive;
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(extension)) return FileImage;
  if (["vsd", "vsdx"].includes(extension)) return Network;
  return FileText;
}
