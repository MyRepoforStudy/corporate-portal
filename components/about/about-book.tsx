"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building,
  Check,
  Clock,
  Flag,
  Gift,
  Hand,
  Landmark,
  ListOrdered,
  Scale,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatCount } from "@/lib/i18n/format";
import { chapterLength, plainText, readingMinutes, type AboutChapterView } from "@/lib/about";
import { MOUNTAIN_PATHS } from "@/components/layout/portal-background";
import { RichText } from "@/components/about/rich-text";
import s from "./about-book.module.css";

// The «О нас» page (Welcome Book): the chapters as cards; a card grows into its chapter (cover with the Almaty
// mountains, then the sections, which appear as the page scrolls), «Следующая глава» at the end, «Все главы» back.
// The open chapter is in the URL (?chapter=<key>): a link opens it, and the browser's Back returns to the cards.
// Only history.pushState / replaceState are used - Next.js syncs them with useSearchParams, nothing is fetched.

/** Icons of the chapters of the Welcome Book, by key; a chapter added in the admin gets the book. */
const CHAPTER_ICONS: Record<string, LucideIcon> = {
  welcome: Hand,
  "about-bank": Landmark,
  start: Flag,
  conditions: Gift,
  rules: Scale,
  office: Building,
  governance: Users,
};

/** The chapters this browser has opened («Открывали» on the cards, «Продолжить»). */
const OPENED_STORAGE = "about:opened";
const FLY_MS = 560;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad = (n: number) => String(n).padStart(2, "0");
const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));

function findCard(grid: HTMLElement | null, key: string): HTMLElement | null {
  return grid?.querySelector<HTMLElement>(`[data-chapter="${CSS.escape(key)}"]`) ?? null;
}

/** After a move the keyboard focus goes to the chapter title (or back to the card), not lost with the old view. */
function focusTitle(article: HTMLElement | null) {
  article?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}

function readOpened(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(OPENED_STORAGE) ?? "[]");
    return Array.isArray(saved) ? saved.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

// --- the card that becomes the cover (and back) ------------------------------------------------------------------

type Box = { left: string; top: string; width: string; height: string };
const boxOf = (rect: DOMRect): Box => ({
  left: `${rect.left}px`,
  top: `${rect.top}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`,
});

/** A copy of what is on screen, in a fixed box over the page. */
function copyOf(node: HTMLElement): HTMLElement {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  return copy;
}

/**
 * A stand-in that sits where the card (or the cover) is, then flies to where the cover (or the card) appears and
 * cross-fades into it. It lives in <body>, outside React, and is removed when the real element is in place.
 */
function startFlight(rect: DOMRect, node: HTMLElement, radius: string) {
  const ghost = document.createElement("div");
  ghost.className = s.ghost;
  ghost.setAttribute("aria-hidden", "true");
  const layer = (content: HTMLElement) => {
    const wrap = document.createElement("div");
    wrap.className = s.ghostLayer;
    wrap.appendChild(content);
    ghost.appendChild(wrap);
    return wrap;
  };
  const first = layer(copyOf(node));
  Object.assign(ghost.style, boxOf(rect), { borderRadius: radius });
  document.body.appendChild(ghost);

  return {
    async to(target: DOMRect, targetNode: HTMLElement, targetRadius: string) {
      const second = layer(copyOf(targetNode));
      second.style.opacity = "0";
      const move = ghost.animate(
        [
          { ...boxOf(rect), borderRadius: radius },
          { ...boxOf(target), borderRadius: targetRadius },
        ],
        { duration: FLY_MS, easing: EASE, fill: "forwards" }
      );
      first.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY_MS * 0.4, easing: "ease-out", fill: "forwards" });
      second.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: FLY_MS * 0.5,
        delay: FLY_MS * 0.25,
        easing: "ease-out",
        fill: "forwards",
      });
      await move.finished.catch(() => undefined);
    },
    remove: () => ghost.remove(),
  };
}

/** The layers of the cover move at their own speed while the page scrolls (data-depth: share of the scroll). */
function placeCover(cover: HTMLElement | null) {
  if (!cover) return;
  const rect = cover.getBoundingClientRect();
  if (rect.bottom < -100 || rect.top > window.innerHeight + 100) return;
  const offset = rect.top + rect.height / 2 - window.innerHeight / 2;
  cover.querySelectorAll<HTMLElement | SVGElement>("[data-depth]").forEach((el) => {
    const limit = Number(el.dataset.limit ?? 36);
    const y = Math.max(-limit, Math.min(limit, -offset * Number(el.dataset.depth)));
    el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  });
}

function CoverMountains() {
  const layer = (name: string, depth: number, paths: string[]) => (
    <svg
      className={`${s.mtn} ${name}`}
      data-depth={depth}
      viewBox="0 0 1440 400"
      preserveAspectRatio="none"
      focusable="false"
      aria-hidden="true"
    >
      {paths.map((d, i) => (
        <path key={i} className={i === 0 ? s.ridge : s.caps} d={d} />
      ))}
    </svg>
  );
  return (
    <div className={s.coverArt} aria-hidden="true">
      {layer(s.mtnFar, 0.12, [MOUNTAIN_PATHS.far, MOUNTAIN_PATHS.caps])}
      {layer(s.mtnMid, 0.07, [MOUNTAIN_PATHS.mid])}
      {layer(s.mtnNear, 0.025, [MOUNTAIN_PATHS.near])}
    </div>
  );
}

// --- the page ----------------------------------------------------------------------------------------------------

/** How the open chapter came: from its card (the cover is already in place), from the previous chapter, or
    straight from a link (what is on screen shows at once). */
type Entry = "card" | "next" | "link";

export function AboutBook({
  chapters,
  locale,
  dict,
}: {
  chapters: AboutChapterView[];
  locale: Locale;
  dict: Dictionary["about"];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const keys = useMemo(() => new Set(chapters.map((chapter) => chapter.key)), [chapters]);
  const asked = params.get("chapter");
  const wanted = asked && keys.has(asked) ? asked : null;

  const [openKey, setOpenKey] = useState<string | null>(wanted);
  const [entry, setEntry] = useState<Entry>("link");
  /** Cards: the one in flight is hidden; `gridAway` fades the others out while a card leaves. */
  const [hiddenCard, setHiddenCard] = useState<string | null>(null);
  const [gridAway, setGridAway] = useState(false);
  /** Chapter: hidden while its card flies in; fading out before the next chapter. */
  const [chapterHidden, setChapterHidden] = useState(false);
  const [chapterLeaving, setChapterLeaving] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);

  const gridRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const coverRef = useRef<HTMLElement>(null);
  const openRef = useRef(openKey);
  const keysRef = useRef(keys);
  keysRef.current = keys;
  const busy = useRef(false);
  /** The open chapter was pushed onto the history from the cards: «Все главы» then goes back instead. */
  const pushed = useRef(false);

  const minutes = useMemo(() => chapters.map((chapter) => readingMinutes(chapterLength(chapter))), [chapters]);
  const totalMinutes = useMemo(
    () => readingMinutes(chapters.reduce((sum, chapter) => sum + chapterLength(chapter), 0)),
    [chapters]
  );
  const totalSections = chapters.reduce((sum, chapter) => sum + chapter.sections.length, 0);

  const markOpened = useCallback((key: string) => {
    const saved = readOpened();
    if (!saved.includes(key)) {
      saved.push(key);
      try {
        window.localStorage.setItem(OPENED_STORAGE, JSON.stringify(saved));
      } catch {
        // storage off or full: the marks just are not kept
      }
    }
    setOpened(saved);
  }, []);

  useEffect(() => {
    setOpened(readOpened());
    if (openRef.current) markOpened(openRef.current);
  }, [markOpened]);

  // --- the three moves: card -> chapter, chapter -> card, chapter -> next chapter -----------------------------

  const openFromCard = useCallback(async (key: string) => {
    const card = findCard(gridRef.current, key);
    if (!card || reducedMotion()) {
      openRef.current = key;
      flushSync(() => {
        setOpenKey(key);
        setEntry("link");
      });
      window.scrollTo(0, 0);
      focusTitle(articleRef.current);
      return;
    }
    const flight = startFlight(card.getBoundingClientRect(), card, "16px");
    flushSync(() => {
      setHiddenCard(key);
      setGridAway(true);
    });
    await wait(150);
    openRef.current = key;
    flushSync(() => {
      setOpenKey(key);
      setEntry("card");
      setChapterHidden(true);
      setHiddenCard(null);
      setGridAway(false);
    });
    window.scrollTo(0, 0);
    const cover = coverRef.current;
    if (cover) {
      placeCover(cover);
      await flight.to(cover.getBoundingClientRect(), cover, "16px 16px 0 0");
    }
    flushSync(() => setChapterHidden(false));
    await nextFrame();
    flight.remove();
    focusTitle(articleRef.current);
  }, []);

  const closeToCards = useCallback(async () => {
    const key = openRef.current;
    const cover = coverRef.current;
    window.scrollTo(0, 0);
    if (!key || !cover || reducedMotion()) {
      openRef.current = null;
      flushSync(() => setOpenKey(null));
      const card = key ? findCard(gridRef.current, key) : null;
      card?.scrollIntoView({ block: "nearest" });
      card?.focus({ preventScroll: true });
      return;
    }
    const flight = startFlight(cover.getBoundingClientRect(), cover, "16px 16px 0 0");
    openRef.current = null;
    flushSync(() => {
      setOpenKey(null);
      setHiddenCard(key);
    });
    const card = findCard(gridRef.current, key);
    if (card) {
      // A card of the last row can be below the window when the page is at the top: bring it in first.
      card.scrollIntoView({ block: "nearest" });
      await flight.to(card.getBoundingClientRect(), card, "16px");
    }
    flushSync(() => setHiddenCard(null));
    await nextFrame();
    flight.remove();
    findCard(gridRef.current, key)?.focus({ preventScroll: true });
  }, []);

  const switchChapter = useCallback(async (key: string) => {
    if (!reducedMotion()) {
      flushSync(() => setChapterLeaving(true));
      await wait(240);
    }
    openRef.current = key;
    flushSync(() => {
      setOpenKey(key);
      setChapterLeaving(false);
      setEntry("next");
    });
    window.scrollTo(0, 0);
    focusTitle(articleRef.current);
  }, []);

  /** Brings the page to what the URL asks for (after a click, Back / Forward, a link in the menu). */
  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      // The effect below calls this while React is still inside its commit (Back / Forward change the URL), and
      // flushSync of the moves does nothing there: they start a microtask later, when React is done.
      await Promise.resolve();
      for (let step = 0; step < 3; step++) {
        const inUrl = new URLSearchParams(window.location.search).get("chapter");
        const want = inUrl && keysRef.current.has(inUrl) ? inUrl : null;
        const have = openRef.current;
        if (want === have) break;
        if (want === null) {
          pushed.current = false;
          await closeToCards();
        } else {
          markOpened(want);
          await (have === null ? openFromCard(want) : switchChapter(want));
        }
      }
    } finally {
      busy.current = false;
    }
  }, [closeToCards, markOpened, openFromCard, switchChapter]);

  useEffect(() => {
    void sync();
  }, [wanted, sync]);

  useEffect(() => {
    const onPopState = () => requestAnimationFrame(() => void sync());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [sync]);

  const goTo = (key: string | null, how: "push" | "replace") => {
    const url = key ? `${pathname}?chapter=${encodeURIComponent(key)}` : pathname;
    if (how === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    void sync();
  };

  const openChapter = (key: string) => {
    if (busy.current) return;
    pushed.current = true;
    goTo(key, "push");
  };

  const nextChapter = (key: string) => {
    if (busy.current) return;
    goTo(key, "replace");
  };

  const showAll = () => {
    if (busy.current) return;
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      goTo(null, "replace");
    }
  };

  // --- the open chapter: sections appear as they scroll into view, the cover moves with the scroll ------------

  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article || chapterHidden) return;
    // A section fades in when its top comes into the window. A timeline or a row of people inside it
    // (components/about/rich-text.tsx) plays its own animation later, once it is itself well inside the window:
    // otherwise a long section would have drawn its timeline while it was still below the edge.
    const sections = Array.from(article.querySelectorAll<HTMLElement>("[data-reveal]"));
    const pieces = Array.from(article.querySelectorAll<HTMLElement>("[data-timeline], [data-people]"));
    const show = (el: Element) => el.setAttribute("data-in", "");
    const still = reducedMotion();
    // Opened from a link: what is already on screen stays as it is, only what is below comes in on scroll.
    if (still || entry === "link") {
      [...sections, ...pieces].forEach((el) => {
        if (still || el.getBoundingClientRect().top < window.innerHeight) show(el);
      });
    }
    article.setAttribute("data-animate", "");
    if (still) return;
    const watch = (items: HTMLElement[], options: IntersectionObserverInit) => {
      const observer = new IntersectionObserver((records) => {
        for (const record of records) {
          if (!record.isIntersecting) continue;
          show(record.target);
          observer.unobserve(record.target);
        }
      }, options);
      items.forEach((el) => {
        if (!el.hasAttribute("data-in")) observer.observe(el);
      });
      return observer;
    };
    // 120px (not a share of the window): even the last piece of the last chapter can scroll that high.
    const observers = [
      watch(sections, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 }),
      watch(pieces, { rootMargin: "0px 0px -120px 0px", threshold: 0 }),
    ];
    return () => observers.forEach((observer) => observer.disconnect());
  }, [openKey, chapterHidden, entry]);

  useEffect(() => {
    if (!openKey || reducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      placeCover(coverRef.current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [openKey]);

  // --- markup --------------------------------------------------------------------------------------------------

  const total = chapters.length;
  const index = openKey ? chapters.findIndex((chapter) => chapter.key === openKey) : -1;
  const chapter = index >= 0 ? chapters[index] : null;

  /** What is inside a chapter, for its card: the first section titles, or the start of its own text. */
  const preview = (item: AboutChapterView) => {
    if (item.sections.length === 0) return plainText(item.body).slice(0, 160);
    const titles = item.sections.slice(0, 3).map((section) => section.title).join(" · ");
    const rest = item.sections.length - 3;
    return rest > 0 ? `${titles} ${fill(dict.more, { n: rest })}` : titles;
  };

  const renderCards = () => {
    const openedCount = chapters.filter((item) => opened.includes(item.key)).length;
    const upNext = chapters.find((item) => !opened.includes(item.key)) ?? chapters[0];
    const startLabel = openedCount === 0 ? dict.start : openedCount === total ? dict.again : dict.continue;
    return (
      <div ref={gridRef} className={s.cards} data-away={gridAway || undefined}>
        <div className={s.intro}>
          <div className="min-w-0">
            <p className={s.introTitle}>{dict.bookTitle}</p>
            <p className={s.introText}>
              {dict.intro} {fill(dict.opened, { n: openedCount, total })}
            </p>
          </div>
          <div className={s.introSide}>
            <span className={s.progress} aria-hidden="true">
              <span style={{ width: `${(openedCount / total) * 100}%` }} />
            </span>
            <button type="button" className={s.primary} onClick={() => openChapter(upNext.key)}>
              {startLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={s.grid}>
          {chapters.map((item, i) => {
            const Icon = CHAPTER_ICONS[item.key] ?? BookOpen;
            const seen = opened.includes(item.key);
            return (
              <button
                key={item.key}
                type="button"
                data-chapter={item.key}
                style={{ "--i": i + 1 } as CSSProperties}
                className={`${s.card} ${hiddenCard === item.key ? s.hidden : ""}`}
                onClick={() => openChapter(item.key)}
              >
                <span className={s.cardTop}>
                  <span className={s.cardIcon}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className={s.cardNum} aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                </span>
                <span className={s.cardTitle}>{item.title}</span>
                <span className={s.cardPreview}>{preview(item)}</span>
                <span className={s.cardMeta}>
                  <span>
                    {formatCount(item.sections.length, dict.sections, locale)} · {fill(dict.minutesShort, { n: minutes[i] })}
                  </span>
                  {seen ? (
                    <span className={s.seen}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {dict.seen}
                    </span>
                  ) : (
                    <span className={s.go}>
                      {dict.open}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderChapter = (item: AboutChapterView, i: number) => {
    const next = chapters[i + 1];
    const position = fill(dict.chapterOf, { n: i + 1, total });
    return (
      <>
        <div className={s.toolbar}>
          <button type="button" className={s.back} onClick={showAll}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {dict.allChapters}
          </button>
          <span className={s.crumb}>{position}</span>
        </div>

        <article
          key={item.key}
          ref={articleRef}
          className={s.chapter}
          data-entry={entry}
          data-hidden={chapterHidden || undefined}
          data-leaving={chapterLeaving || undefined}
          aria-labelledby={`about-chapter-${item.key}`}
        >
          <header ref={coverRef} className={s.cover}>
            <CoverMountains />
            <span className={s.coverNum} data-depth="0.22" data-limit="70" aria-hidden="true">
              {pad(i + 1)}
            </span>
            <div className={s.coverText}>
              <p className={s.eyebrow}>{position}</p>
              <h2 id={`about-chapter-${item.key}`} tabIndex={-1} className={s.coverTitle}>
                {item.title}
              </h2>
              <p className={s.coverMeta}>
                <span>
                  <ListOrdered className="h-4 w-4" aria-hidden="true" />
                  {formatCount(item.sections.length, dict.sections, locale)}
                </span>
                <span>
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  {fill(dict.minutesShort, { n: minutes[i] })}
                </span>
              </p>
            </div>
          </header>

          <div className={s.sections}>
            {item.body.trim() && (
              <div data-reveal className={s.chapterText}>
                <RichText text={item.body} variant="book" />
              </div>
            )}
            {item.sections.map((section) => (
              <section key={section.key} data-reveal className={s.section}>
                <h3 className={s.sectionTitle}>{section.title}</h3>
                {section.body.trim() && <RichText text={section.body} variant="book" />}
              </section>
            ))}
          </div>

          {next ? (
            <button type="button" className={s.next} onClick={() => nextChapter(next.key)}>
              <span className="min-w-0">
                <span className={s.nextLabel}>{dict.nextChapter}</span>
                <span className={s.nextTitle}>
                  {pad(i + 2)} · {next.title}
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className={s.next} onClick={showAll}>
              <span className="min-w-0">
                <span className={s.nextLabel}>{dict.lastChapter}</span>
                <span className={s.nextTitle}>{dict.backToAll}</span>
              </span>
              <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </article>
      </>
    );
  };

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className="text-xl font-semibold text-gray-900">{dict.title}</h1>
        {total > 0 && (
          <p className="mt-1 text-sm text-gray-500">
            {fill(dict.subtitle, {
              chapters: formatCount(total, dict.chapters, locale),
              sections: formatCount(totalSections, dict.sections, locale),
              minutes: formatCount(totalMinutes, dict.minutes, locale),
            })}
          </p>
        )}
      </header>
      {total === 0 ? (
        <p className="text-sm text-gray-500">{dict.empty}</p>
      ) : chapter ? (
        renderChapter(chapter, index)
      ) : (
        renderCards()
      )}
    </div>
  );
}
