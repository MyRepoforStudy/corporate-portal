"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Briefcase, CalendarClock, Info, Lock, MapPin } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatCount, formatDateLong, formatDateUntil } from "@/lib/i18n/format";
import { daysUntil } from "@/lib/tenure";
import { RichText } from "@/components/about/rich-text";
import { EmptyState } from "@/components/ui/empty-state";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { ApplyModal, type ApplicantPreview } from "@/components/vacancies/apply-modal";
import { AdaptiveImage } from "@/components/home/adaptive-image";
import { ImageViewer } from "@/components/ui/image-viewer";
import { VacancyInfoCard } from "@/components/vacancies/vacancy-info-card";
import type { VacancyInfo } from "@/lib/vacancy-info-types";
import { AppearScope } from "@/components/ui/appear-scope";
import { ExpandableBlock } from "@/components/ui/expandable-block";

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
const DAY_MS = 86_400_000;
/** From this many days left the deadline turns red and pulses. */
const URGENT_DAYS = 3;

/**
 * "Приём резюме до 15 декабря · Осталось 4 дня" and a bar that fills as the time from publication to the end of the
 * last day runs out. The count needs today's date, so it appears once the page is live (the server only gives the
 * date); the bar grows as its card appears.
 */
function Deadline({
  posting,
  locale,
  dict,
}: {
  posting: BoardPosting & { closesAt: string };
  locale: Locale;
  dict: Dictionary["vacancies"];
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const left = now === null ? null : daysUntil(posting.closesAt, new Date(now));
  const urgent = left !== null && left >= 0 && left <= URGENT_DAYS;
  let share = 0;
  if (now !== null) {
    const start = new Date(posting.createdAt).getTime();
    const end = new Date(posting.closesAt).getTime() + DAY_MS;
    share = end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : 1;
  }

  return (
    <div className="min-w-0 max-w-sm flex-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
        <span
          className={`inline-flex items-center gap-1 font-medium ${
            urgent ? "text-brand-700 dark:text-brand-300" : "text-gray-600"
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {dict.closesAt.replace("{date}", deadlineText(posting.closesAt, locale))}
        </span>
        {left !== null && left >= 0 && (
          <span
            className={`fade-in inline-flex items-center gap-1.5 ${
              urgent ? "font-semibold text-brand-700 dark:text-brand-300" : "text-gray-500"
            }`}
          >
            {urgent && (
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-600" />
              </span>
            )}
            {left === 0 ? dict.lastDay : formatCount(left, dict.daysLeft, locale)}
          </span>
        )}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
        {now !== null && (
          <div
            className={`appear-grow h-full rounded-full ${urgent ? "bg-brand-600" : "bg-gray-400"}`}
            style={{ width: `${share * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}

/** «Работа в БНК» stays in view while the list scrolls - but only when all of it fits in the window. */
function StickyIfFits({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setFits(el.offsetHeight <= window.innerHeight - 48);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);

  return (
    <div ref={ref} className={fits ? "xl:sticky xl:top-6" : undefined}>
      {children}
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
  /** Where the «Откликнуться» button was: the window grows out of it. */
  const [origin, setOrigin] = useState<DOMRect | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  return (
    <>
      <AppearScope className={info ? "max-w-6xl space-y-6" : "max-w-4xl space-y-6"}>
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
                {postings.map((posting, index) => (
                  <article
                    key={posting.id}
                    data-appear=""
                    style={{ "--reveal-i": index } as CSSProperties}
                    className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
                  >
                    {posting.imageUrl && (
                      // The cover: a tall or wide picture is shown whole (AdaptiveImage); a click opens it at full size.
                      <button
                        type="button"
                        onClick={() => setViewing(posting.imageUrl)}
                        aria-label={common.openPhoto}
                        className="group block w-full overflow-hidden"
                      >
                        <AdaptiveImage
                          key={posting.imageUrl}
                          src={posting.imageUrl}
                          className="h-48 w-full transition-transform duration-700 ease-out group-hover:scale-[1.03] sm:h-64"
                        />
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
                            <span>{dict.publishedAt.replace("{date}", dayText(new Date(posting.createdAt), locale))}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <ExpandableBlock collapsedHeight={COLLAPSED_PX} moreLabel={dict.showMore} lessLabel={dict.showLess}>
                          <RichText text={posting.description} />
                        </ExpandableBlock>
                      </div>

                      <div className="mt-4 flex items-center justify-end gap-4 border-t border-gray-100 pt-4">
                        {posting.closesAt && (
                          <Deadline posting={{ ...posting, closesAt: posting.closesAt }} locale={locale} dict={dict} />
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            setOrigin(e.currentTarget.getBoundingClientRect());
                            setApplyingTo(posting);
                          }}
                          disabled={!canApply}
                          title={canApply ? undefined : dict.applyUnavailable}
                          className="ml-auto shrink-0 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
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

          {info && (
            <StickyIfFits>
              <VacancyInfoCard info={info} title={dict.infoTitle} />
            </StickyIfFits>
          )}
        </div>
      </AppearScope>

      {/* The windows sit outside the spaced column: a fixed overlay with a top margin would leave a strip uncovered. */}
      {applyingTo && (
        <ApplyModal
          posting={{ id: applyingTo.id, title: applyingTo.title, department: applyingTo.department?.name ?? null }}
          applicant={applicant}
          dict={dict.modal}
          origin={origin}
          onClose={() => setApplyingTo(null)}
        />
      )}

      {viewing && <ImageViewer src={viewing} closeLabel={common.close} onClose={() => setViewing(null)} />}
    </>
  );
}
