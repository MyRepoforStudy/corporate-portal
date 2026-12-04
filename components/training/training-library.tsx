"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Download, ExternalLink, Eye, FileText, GraduationCap, Link2, Search, SearchX } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatFileSize } from "@/lib/i18n/format";
import { fileExtension, linkHost } from "@/lib/training";
import { RichText } from "@/components/about/rich-text";
import { EmptyState } from "@/components/ui/empty-state";
import { materialIcon } from "@/components/training/material-icon";
import { AppearScope } from "@/components/ui/appear-scope";
import { ExpandableBlock } from "@/components/ui/expandable-block";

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

/** The part of a title the search found, marked ("Отчёт о **работе**"). */
function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  if (!query) return text;
  const lower = text.toLocaleLowerCase();
  // A letter whose lower case is longer (rare) would shift the positions: then nothing is marked.
  if (lower.length !== text.length) return text;
  const parts: ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(query); at !== -1; at = lower.indexOf(query, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} className="rounded-[3px] bg-amber-200/80 px-px text-inherit dark:bg-amber-400/30">
        {text.slice(at, at + query.length)}
      </mark>
    );
    from = at + query.length;
  }
  if (from === 0) return text;
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

interface Chip {
  id: string | null;
  label: string;
  count?: number;
}

/**
 * The section filter: the red highlight slides from the old chip to the new one. Until it has been measured (the
 * page has just arrived) the chosen chip paints itself red, so it is never without it.
 */
function SectionChips({
  chips,
  active,
  onPick,
}: {
  chips: Chip[];
  active: string | null;
  onPick: (id: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [glide, setGlide] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const chip = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      setPill(chip ? { x: chip.offsetLeft, y: chip.offsetTop, w: chip.offsetWidth, h: chip.offsetHeight } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  // The first placement is not animated; every move after it is.
  useLayoutEffect(() => {
    if (!pill || glide) return;
    const frame = requestAnimationFrame(() => setGlide(true));
    return () => cancelAnimationFrame(frame);
  }, [pill, glide]);

  return (
    <div ref={box} className="relative flex flex-wrap gap-1.5">
      {pill && (
        <span
          aria-hidden="true"
          className={`absolute left-0 top-0 rounded-full bg-brand-600 shadow-sm ${
            glide ? "transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]" : ""
          }`}
          style={{ width: pill.w, height: pill.h, transform: `translate(${pill.x}px, ${pill.y}px)` }}
        />
      )}
      {chips.map((chip) => {
        const isActive = chip.id === active;
        return (
          <button
            key={chip.id ?? "all"}
            type="button"
            onClick={() => onPick(chip.id)}
            aria-pressed={isActive}
            className={`relative rounded-full border px-3 py-1 text-sm font-medium transition-colors duration-300 ${
              isActive
                ? `border-transparent text-white ${pill ? "" : "bg-brand-600"}`
                : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-100"
            }`}
          >
            {chip.label}
            {chip.count !== undefined && <span className="ml-1.5 opacity-70">{chip.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

const primaryButton =
  "inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-700";
const secondaryButton =
  "inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50";

function MaterialCard({
  material,
  query,
  index,
  locale,
  dict,
}: {
  material: LibraryMaterial;
  /** The search, in lower case: found words are marked in the title and the file name. */
  query: string;
  /** Turn in which the card rises on the first screen. */
  index: number;
  locale: Locale;
  dict: Dict;
}) {
  const Icon = materialIcon(material);
  const { fileUrl, fileName, linkUrl } = material;
  // A PDF opens in the browser; Word, Excel and PowerPoint files can only be downloaded.
  const isPdf = fileName ? fileExtension(fileName) === "pdf" : false;

  return (
    <article
      id={`material-${material.id}`}
      data-appear=""
      data-flip={`m-${material.id}`}
      style={{ "--reveal-i": index } as CSSProperties}
      className="scroll-mt-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-900"
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-[15px] font-semibold text-gray-900">
              <Highlight text={material.title} query={query} />
            </h3>
            {material.isNew && (
              <span className="badge-shine rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-medium text-white shadow-sm">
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
                    <Highlight text={fileName} query={query} />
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
          <ExpandableBlock collapsedHeight={COLLAPSED_PX} moreLabel={dict.showMore} lessLabel={dict.showLess}>
            <RichText text={material.content} />
          </ExpandableBlock>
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
  const q = query.trim().toLocaleLowerCase();

  const visible = useMemo(
    () =>
      sections
        .filter((section) => sectionId === null || section.id === sectionId)
        .map((section) =>
          // A search that hits the name of a section shows all of it.
          !q || section.title.toLocaleLowerCase().includes(q)
            ? section
            : { ...section, materials: section.materials.filter((material) => matches(material, q)) }
        )
        .filter((section) => section.materials.length > 0),
    [sections, q, sectionId]
  );

  // A filter or a search rearranges the list smoothly: the cards that stay glide from where they were to where they
  // are now (FLIP); new ones rise into place (AppearScope), the ones that go simply leave.
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);

  function change(apply: () => void) {
    const root = list.current;
    if (root && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const rects = new Map<string, DOMRect>();
      root.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
        rects.set(el.dataset.flip!, el.getBoundingClientRect());
      });
      before.current = rects;
    }
    apply();
  }

  useLayoutEffect(() => {
    const rects = before.current;
    before.current = null;
    const root = list.current;
    if (!rects || !root) return;
    root.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      const old = rects.get(el.dataset.flip!);
      if (!old) return;
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
        duration: 420,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    });
  }, [visible]);

  const chips: Chip[] = [
    { id: null, label: dict.allSections },
    ...sections.map((section) => ({ id: section.id, label: section.title, count: section.materials.length })),
  ];

  // The turn of each card on the first screen: one after another down the page.
  let turn = 0;

  return (
    <AppearScope className="max-w-4xl space-y-6">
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
              onChange={(e) => {
                const value = e.target.value;
                change(() => setQuery(value));
              }}
              placeholder={dict.searchPlaceholder}
              aria-label={dict.searchPlaceholder}
              className="w-full rounded-md border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </label>
        )}
      </div>

      {sections.length > 1 && (
        <SectionChips chips={chips} active={sectionId} onPick={(id) => change(() => setSectionId(id))} />
      )}

      {sections.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white">
          <EmptyState icon={GraduationCap} text={dict.empty} />
        </div>
      ) : visible.length === 0 ? (
        <div className="fade-in rounded-lg border border-gray-200 bg-white">
          <EmptyState icon={SearchX} text={dict.noResults} />
        </div>
      ) : (
        <div ref={list} className="space-y-6">
          {visible.map((section) => (
            <section key={section.id} aria-labelledby={`training-section-${section.id}`} className="space-y-3">
              <div data-appear="" data-flip={`s-${section.id}`} style={{ "--reveal-i": turn } as CSSProperties}>
                <h2 id={`training-section-${section.id}`} className="text-base font-semibold text-gray-900">
                  <Highlight text={section.title} query={q} />
                </h2>
                {section.description && <p className="text-sm text-gray-500">{section.description}</p>}
              </div>
              <div className="space-y-3">
                {section.materials.map((material) => (
                  <MaterialCard
                    key={material.id}
                    material={material}
                    query={q}
                    index={turn++}
                    locale={locale}
                    dict={dict}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </AppearScope>
  );
}
