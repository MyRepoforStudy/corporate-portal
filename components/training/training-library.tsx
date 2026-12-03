"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download, ExternalLink, Eye, FileText, GraduationCap, Link2, Search, SearchX } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatFileSize } from "@/lib/i18n/format";
import { fileExtension, linkHost } from "@/lib/training";
import { RichText } from "@/components/about/rich-text";
import { EmptyState } from "@/components/ui/empty-state";
import { materialIcon } from "@/components/training/material-icon";

export interface LibraryMaterial {
  id: string;
  title: string;
  /** Simple Markdown (components/about/rich-text.tsx), null = no text. */
  content: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  linkUrl: string | null;
  /** Added in the last two weeks (decided on the server, so the page and its hydration agree). */
  isNew: boolean;
}

export interface LibrarySection {
  id: string;
  title: string;
  description: string | null;
  materials: LibraryMaterial[];
}

type Dict = Dictionary["training"];

const COLLAPSED_PX = 200;

/** A long text shows its beginning and "Показать полностью"; a short one is shown whole. */
function CollapsibleText({ text, dict }: { text: string; dict: Dict }) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight > COLLAPSED_PX + 8);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div>
      <div
        ref={ref}
        className="relative overflow-hidden"
        style={{ maxHeight: expanded || !overflows ? undefined : COLLAPSED_PX }}
      >
        <RichText text={text} />
        {overflows && !expanded && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent" />
        )}
      </div>
      {overflows && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-2 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          {expanded ? dict.showLess : dict.showMore}
        </button>
      )}
    </div>
  );
}

const primaryButton =
  "inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-700";
const secondaryButton =
  "inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50";

function MaterialCard({ material, locale, dict }: { material: LibraryMaterial; locale: Locale; dict: Dict }) {
  const Icon = materialIcon(material);
  const { fileUrl, fileName, linkUrl } = material;
  // A PDF opens in the browser; Word, Excel and PowerPoint files can only be downloaded.
  const isPdf = fileName ? fileExtension(fileName) === "pdf" : false;

  return (
    <article id={`material-${material.id}`} className="scroll-mt-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-900"
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-[15px] font-semibold text-gray-900">{material.title}</h3>
            {material.isNew && (
              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-medium text-white shadow-sm">
                {dict.newBadge}
              </span>
            )}
          </div>
          {(fileName || linkUrl) && (
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
              {fileName && (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate" title={fileName}>
                    {fileName}
                  </span>
                  {material.fileSize !== null && (
                    <span className="shrink-0">· {formatFileSize(material.fileSize, locale)}</span>
                  )}
                </span>
              )}
              {linkUrl && (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                  <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{linkHost(linkUrl)}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {material.content && (
        <div className="mt-4">
          <CollapsibleText text={material.content} dict={dict} />
        </div>
      )}

      {(fileUrl || linkUrl) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
          {fileUrl && isPdf && (
            <a href={fileUrl} target="_blank" rel="noopener" className={primaryButton}>
              <Eye className="h-4 w-4" aria-hidden="true" />
              {dict.open}
            </a>
          )}
          {fileUrl && (
            <a href={fileUrl} download={fileName ?? true} className={isPdf ? secondaryButton : primaryButton}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {dict.download}
            </a>
          )}
          {linkUrl && (
            <a
              href={linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={fileUrl ? secondaryButton : primaryButton}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {dict.openLink}
            </a>
          )}
        </div>
      )}
    </article>
  );
}

function matches(material: LibraryMaterial, query: string): boolean {
  return [material.title, material.content ?? "", material.fileName ?? ""].some((text) =>
    text.toLocaleLowerCase().includes(query)
  );
}

/** "Обучение": the sections HR filled in, a search over the materials and a filter by section. */
export function TrainingLibrary({
  sections,
  locale,
  dict,
}: {
  /** Only sections with published materials (lib/training-db.ts). */
  sections: LibrarySection[];
  locale: Locale;
  dict: Dict;
}) {
  const [query, setQuery] = useState("");
  const [sectionId, setSectionId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return sections
      .filter((section) => sectionId === null || section.id === sectionId)
      .map((section) =>
        // A search that hits the name of a section shows all of it.
        !q || section.title.toLocaleLowerCase().includes(q)
          ? section
          : { ...section, materials: section.materials.filter((material) => matches(material, q)) }
      )
      .filter((section) => section.materials.length > 0);
  }, [sections, query, sectionId]);

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm font-medium transition ${
      active ? "bg-brand-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
    }`;

  return (
    <div className="max-w-4xl space-y-6">
      {/* The subtitle wraps (a long Kazakh one too) rather than pushing the search under it. */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-[16rem] flex-1">
          <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
          <p className="text-sm text-gray-500">{dict.subtitle}</p>
        </div>
        {sections.length > 0 && (
          <label className="relative block w-full shrink-0 sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              aria-label={dict.searchPlaceholder}
              className="w-full rounded-md border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </label>
        )}
      </div>

      {sections.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSectionId(null)}
            aria-pressed={sectionId === null}
            className={chip(sectionId === null)}
          >
            {dict.allSections}
          </button>
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setSectionId(section.id)}
              aria-pressed={sectionId === section.id}
              className={chip(sectionId === section.id)}
            >
              {section.title}{" "}
              <span className="ml-0.5 opacity-70">{section.materials.length}</span>
            </button>
          ))}
        </div>
      )}

      {sections.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white">
          <EmptyState icon={GraduationCap} text={dict.empty} />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white">
          <EmptyState icon={SearchX} text={dict.noResults} />
        </div>
      ) : (
        visible.map((section) => (
          <section key={section.id} aria-labelledby={`training-section-${section.id}`} className="space-y-3">
            <div>
              <h2 id={`training-section-${section.id}`} className="text-base font-semibold text-gray-900">
                {section.title}
              </h2>
              {section.description && <p className="text-sm text-gray-500">{section.description}</p>}
            </div>
            <div className="space-y-3">
              {section.materials.map((material) => (
                <MaterialCard key={material.id} material={material} locale={locale} dict={dict} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
