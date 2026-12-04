"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import s from "@/components/compass/compass.module.css";

export interface RouteStop {
  /** id of the block on the page */
  id: string;
  label: string;
}

/** Where on the screen the reader is taken to be: a block counts as reached once its top passes this line. */
const READING_LINE = 0.3;

/**
 * «Маршрут новичка»: the blocks of the page as stops on a line beside it (wide screens only). The line fills in red
 * as the page is read, the stop being read is ringed; a click on a stop glides to its block.
 */
export function CompassRoute({ title, stops }: { title: string; stops: RouteStop[] }) {
  const list = useRef<HTMLOListElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  /** A stop chosen by a click wins until the reader scrolls on their own (the end of the page may stop short). */
  const pinned = useRef<number | null>(null);
  const [centers, setCenters] = useState<number[]>([]);
  const [position, setPosition] = useState({ here: 0, progress: 0 });

  // Centers of the dots in the list: the line runs from the first to the last, the labels may wrap.
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () =>
      setCenters(dots.current.slice(0, stops.length).map((dot) => (dot ? dot.offsetTop + dot.offsetHeight / 2 : 0)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [stops.length]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (pinned.current !== null) {
        setPosition({ here: pinned.current, progress: pinned.current });
        return;
      }
      const line = window.innerHeight * READING_LINE;
      const tops = stops.map(
        (stop) => document.getElementById(stop.id)?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY
      );
      let here = 0;
      tops.forEach((top, i) => {
        if (top <= line) here = i;
      });
      let progress = here;
      if (here < tops.length - 1 && tops[here] <= line) {
        const span = tops[here + 1] - tops[here];
        if (span > 0) progress += Math.min(1, Math.max(0, (line - tops[here]) / span));
      }
      // The last blocks may never reach the line: at the very bottom of the page the route is complete.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atEnd && tops[tops.length - 1] < window.innerHeight) {
        here = stops.length - 1;
        progress = here;
      }
      setPosition({ here, progress });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const release = () => {
      pinned.current = null;
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("keydown", release);
    window.addEventListener("pointerdown", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("keydown", release);
      window.removeEventListener("pointerdown", release);
    };
  }, [stops]);

  function go(index: number) {
    const target = document.getElementById(stops[index].id);
    if (!target) return;
    pinned.current = index;
    setPosition({ here: index, progress: index });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  const first = centers[0] ?? 0;
  const last = centers[centers.length - 1] ?? 0;
  const length = last - first;
  // The filled part ends between two dots in proportion to how far the reader is between their blocks.
  const lower = Math.floor(position.progress);
  const from = centers[lower] ?? last;
  const to = centers[lower + 1] ?? last;
  const reached = centers.length > 1 ? from + (to - from) * (position.progress - lower) : first;
  const fill = length > 0 ? Math.min(1, Math.max(0, (reached - first) / length)) : 0;

  return (
    <nav aria-label={title} className="sticky top-6 hidden w-48 shrink-0 self-start xl:block">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
      <div className="relative">
        {length > 0 && (
          <span className={s.track} style={{ top: first, height: length }} aria-hidden="true">
            <span className={s.fill} style={{ "--p": fill } as CSSProperties} />
          </span>
        )}
        <ol ref={list} className="relative">
          {stops.map((stop, i) => {
            const state = i < position.here ? "done" : i === position.here ? "here" : "ahead";
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={state === "here" ? "step" : undefined}
                  className={`${s.stop} flex w-full items-start gap-3 rounded-md py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500`}
                >
                  <span
                    ref={(el) => {
                      dots.current[i] = el;
                    }}
                    className={`${s.dot} mt-0.5`}
                    data-state={state}
                    style={{ "--i": i } as CSSProperties}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      state === "here"
                        ? "font-semibold text-gray-900"
                        : state === "done"
                          ? "text-gray-700 hover:text-gray-900"
                          : "text-gray-500 hover:text-gray-800"
                    }
                  >
                    {stop.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
