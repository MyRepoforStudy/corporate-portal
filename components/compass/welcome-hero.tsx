"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { ClickablePhoto } from "@/components/ui/photo-lightbox";
import { MOUNTAIN_PATHS } from "@/components/layout/portal-background";
import { formatDateLong, pluralWord } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n";
import s from "@/components/compass/compass.module.css";

/** When the "days in the bank" pill rises (ms after the card appears): the count starts as it shows. */
const DAYS_DELAY_MS = 450;
const COUNT_MS = 1200;

const round = (n: number) => Math.round(n * 100) / 100;

/** 16 marks on the dial: long ones at the four cardinal points, shorter between them. */
const TICKS = Array.from({ length: 16 }, (_, i) => {
  const angle = (i * Math.PI) / 8;
  const inner = i % 4 === 0 ? 32 : i % 2 === 0 ? 35 : 37;
  const point = (r: number) => `${round(50 + r * Math.sin(angle))} ${round(50 - r * Math.cos(angle))}`;
  return `M${point(inner)}L${point(39.5)}`;
}).join("");

/** The Almaty mountains of the portal background, rising behind the card. */
function HeroMountains() {
  const layer = (name: string, paths: string[]) => (
    <svg className={`${s.mtn} ${name}`} viewBox="0 0 1440 400" preserveAspectRatio="none" focusable="false">
      {paths.map((d, i) => (
        <path key={i} className={i === 0 ? s.ridge : s.caps} d={d} />
      ))}
    </svg>
  );
  return (
    <div className={s.heroArt} aria-hidden="true">
      {layer(s.mtnFar, [MOUNTAIN_PATHS.far, MOUNTAIN_PATHS.caps])}
      {layer(s.mtnMid, [MOUNTAIN_PATHS.mid])}
      {layer(s.mtnNear, [MOUNTAIN_PATHS.near])}
    </div>
  );
}

/** A compass whose ring is drawn and whose needle swings in and settles; it trembles when pointed at. */
function CompassEmblem() {
  return (
    <svg className={`${s.emblem} hidden sm:block`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle className={s.face} cx="50" cy="50" r="44" />
      <circle className={s.ring} cx="50" cy="50" r="44" pathLength={1} />
      <path className={s.ticks} d={TICKS} />
      <g className={s.needle}>
        <g className={s.wiggle}>
          <path className={s.needleNorth} d="M50 15 L57 50 L50 50 Z" />
          <path className={s.needleNorthShade} d="M50 15 L43 50 L50 50 Z" />
          <path className={s.needleSouth} d="M50 85 L57 50 L50 50 Z" />
          <path className={s.needleSouthShade} d="M50 85 L43 50 L50 50 Z" />
        </g>
      </g>
      <circle className={s.hub} cx="50" cy="50" r="4" />
    </svg>
  );
}

/**
 * "Вы в банке 37 дней": the number counts up from zero as the pill rises. The page arrives with the real number;
 * the count runs only if the pill has not been seen yet (it rises a moment after the card), so a slow start never
 * shows the number going back to zero.
 */
function DaysInBank({
  days,
  forms,
  firstDayText,
  locale,
}: {
  days: number;
  forms: string[];
  firstDayText: string;
  locale: Locale;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [shown, setShown] = useState(days);

  useEffect(() => {
    const el = ref.current;
    if (!el || days <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rise = typeof el.getAnimations === "function" ? el.getAnimations()[0] : undefined;
    if (!rise) return; // already risen and seen: keep the number
    const wait = Math.max(0, DAYS_DELAY_MS - Number(rise.currentTime ?? 0));
    setShown(0);
    let frame = 0;
    const timer = window.setTimeout(() => {
      const startedAt = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - startedAt) / COUNT_MS);
        setShown(Math.round(days * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, wait);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      setShown(days);
    };
  }, [days]);

  const pill =
    "reveal mt-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800 ring-1 ring-inset ring-brand-100 dark:bg-brand-950/60 dark:text-brand-200 dark:ring-brand-900";

  if (days === 0) {
    return (
      <p ref={ref} className={pill} style={{ animationDelay: `${DAYS_DELAY_MS}ms` }}>
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        {firstDayText}
      </p>
    );
  }

  const [before, after] = pluralWord(shown, forms, locale).split("{n}");
  return (
    <p ref={ref} className={pill} style={{ animationDelay: `${DAYS_DELAY_MS}ms` }}>
      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span aria-hidden="true">
        {before}
        <span className="font-semibold tabular-nums">{shown}</span>
        {after}
      </span>
      <span className="sr-only">{pluralWord(days, forms, locale).replace("{n}", String(days))}</span>
    </p>
  );
}

export function WelcomeHero({
  fullName,
  positionTitle,
  departmentName,
  hireDate,
  daysInBank,
  photoUrl,
  locale,
  title,
  subtitle,
  hireDateLabel,
  daysInBankForms,
  firstDayText,
  openPhotoLabel,
  closePhotoLabel,
}: {
  fullName: string;
  positionTitle: string;
  departmentName: string;
  hireDate: Date | null;
  /** Days since the hire date in Almaty (lib/tenure.ts daysSince), null = no hire date. */
  daysInBank: number | null;
  photoUrl: string | null;
  locale: Locale;
  title: string;
  subtitle: string;
  hireDateLabel: string;
  daysInBankForms: string[];
  firstDayText: string;
  openPhotoLabel: string;
  closePhotoLabel: string;
}) {
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);

  return (
    <div className={`${s.hero} rounded-lg border border-gray-200`}>
      <HeroMountains />
      <div className="flex items-center gap-4 p-5 sm:gap-6 sm:p-6">
        <ClickablePhoto
          src={photoUrl}
          size={72}
          isOpen={isPhotoOpen}
          onOpen={() => setIsPhotoOpen(true)}
          onClose={() => setIsPhotoOpen(false)}
          openLabel={openPhotoLabel}
          closeLabel={closePhotoLabel}
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold text-gray-900 sm:text-xl">{title.replace("{name}", fullName)}</h1>
          <p className="text-sm text-gray-500">{subtitle}</p>
          <p className="mt-1 text-sm text-gray-600">
            {positionTitle} · {departmentName}
          </p>
          {hireDate && (
            <p className="text-xs text-gray-500">
              {hireDateLabel}: {formatDateLong(hireDate, locale, true)}
            </p>
          )}
          {daysInBank !== null && daysInBank >= 0 && (
            <DaysInBank days={daysInBank} forms={daysInBankForms} firstDayText={firstDayText} locale={locale} />
          )}
        </div>
        <CompassEmblem />
      </div>
    </div>
  );
}
