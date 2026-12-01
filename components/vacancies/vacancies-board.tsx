"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Briefcase, CalendarClock, Info, Lock, MapPin } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDateLong, formatDateUntil } from "@/lib/i18n/format";
import { RichText } from "@/components/about/rich-text";
import { EmptyState } from "@/components/ui/empty-state";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { ApplyModal, type ApplicantPreview } from "@/components/vacancies/apply-modal";
import { AdaptiveImage } from "@/components/home/adaptive-image";
import { ImageViewer } from "@/components/ui/image-viewer";
import { VacancyInfoCard } from "@/components/vacancies/vacancy-info-card";
import type { VacancyInfo } from "@/lib/vacancy-info-types";

export interface BoardPosting {
  id: string;
  title: string;
  description: string;
  location: string | null;
  /** ISO date of the last day applications are accepted (00:00 UTC of that day), or null. */
  closesAt: string | null;
  createdAt: string;
  department: { name: string; icon: string | null } | null;
  /** Cover photo (/uploads/...), null = none. */
  imageUrl: string | null;
}

/** The year only when it is not this one ("15 декабря", "10 января 2027 г."). */
function dayText(date: Date, locale: Locale): string {
  return formatDateLong(date, locale, date.getFullYear() !== new Date().getFullYear());
}

/** A deadline is a calendar day stored as 00:00 UTC: show that day wherever the reader is ("до 15 декабря"). */
function deadlineText(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const day = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return formatDateUntil(day, locale, day.getFullYear() !== new Date().getFullYear());
}

const COLLAPSED_PX = 176;

function Description({ text, dict }: { text: string; dict: Dictionary["vacancies"] }) {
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

export function VacanciesBoard({
  postings,
  canApply,
  applicant,
  locale,
  dict,
  common,
  info,
}: {
  postings: BoardPosting[];
  /** False while the HR mailbox or the mail server is not set up: nothing could be delivered. */
  canApply: boolean;
  applicant: ApplicantPreview;
  locale: Locale;
  dict: Dictionary["vacancies"];
  common: Dictionary["common"];
  /** «Работа в БНК»: conditions of work (Admin -> Вакансии); null = not shown. */
  info: VacancyInfo | null;
}) {
  const [applyingTo, setApplyingTo] = useState<BoardPosting | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  return (
    <div className={info ? "max-w-6xl space-y-6" : "max-w-4xl space-y-6"}>
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
        <p className="text-sm text-gray-500">{dict.subtitle}</p>
      </div>

      {/* On a wide screen «Работа в БНК» stands to the right of the list; narrower - below it. */}
      <div className={info ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]" : undefined}>
        <div className="min-w-0 space-y-6">
          <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <p>{dict.privacyNote}</p>
          </div>

          {!canApply && postings.length > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{dict.applyUnavailable}</p>
            </div>
          )}

          {postings.length === 0 ? (
            <div className="rounded-lg border border-gray-200 bg-white">
              <EmptyState icon={Briefcase} text={dict.empty} className="pb-2" />
              <p className="pb-8 text-center text-xs text-gray-500">{dict.emptyHint}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {postings.map((posting) => (
                <article key={posting.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                  {posting.imageUrl && (
                    // The cover: a tall or wide picture is shown whole (AdaptiveImage); a click opens it at full size.
                    <button
                      type="button"
                      onClick={() => setViewing(posting.imageUrl)}
                      aria-label={common.openPhoto}
                      className="block w-full"
                    >
                      <AdaptiveImage key={posting.imageUrl} src={posting.imageUrl} className="h-48 w-full sm:h-64" />
                    </button>
                  )}
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      {posting.department ? (
                        <DepartmentIcon department={posting.department} size={48} />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-900"
                        >
                          <Briefcase className="h-6 w-6" strokeWidth={1.75} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base font-semibold text-gray-900">{posting.title}</h2>
                        {posting.department && <p className="text-sm text-gray-600">{posting.department.name}</p>}
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          {posting.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {posting.location}
                            </span>
                          )}
                          {posting.closesAt && (
                            <span className="inline-flex items-center gap-1 font-medium text-brand-700 dark:text-brand-300">
                              <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {dict.closesAt.replace("{date}", deadlineText(posting.closesAt, locale))}
                            </span>
                          )}
                          <span>{dict.publishedAt.replace("{date}", dayText(new Date(posting.createdAt), locale))}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <Description text={posting.description} dict={dict} />
                    </div>

                    <div className="mt-4 flex justify-end border-t border-gray-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setApplyingTo(posting)}
                        disabled={!canApply}
                        title={canApply ? undefined : dict.applyUnavailable}
                        className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {dict.apply}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {info && <VacancyInfoCard info={info} title={dict.infoTitle} />}
      </div>

      {applyingTo && (
        <ApplyModal
          posting={{ id: applyingTo.id, title: applyingTo.title, department: applyingTo.department?.name ?? null }}
          applicant={applicant}
          dict={dict.modal}
          onClose={() => setApplyingTo(null)}
        />
      )}

      {viewing && <ImageViewer src={viewing} closeLabel={common.close} onClose={() => setViewing(null)} />}
    </div>
  );
}
