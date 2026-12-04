"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

/**
 * A long block shows its beginning and "Показать полностью"; a short one is shown whole. Opening and closing glide
 * to the new height instead of jumping, and the fade at the bottom melts away. Closing a block that was read far
 * down brings its button back into view.
 */
export function ExpandableBlock({
  children,
  collapsedHeight,
  moreLabel,
  lessLabel,
}: {
  children: ReactNode;
  /** Height of the closed block, px. */
  collapsedHeight: number;
  moreLabel: string;
  lessLabel: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = content.current;
    if (!el) return;
    // The content itself is watched (not the clipped frame): pictures that load later make it taller.
    const check = () => setOverflows(el.offsetHeight > collapsedHeight + 8);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsedHeight]);

  function toggle() {
    const el = frame.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = el.getBoundingClientRect().height;
    const next = !expanded;
    flushSync(() => setExpanded(next));
    const to = el.getBoundingClientRect().height;

    // Closing from far below: the page follows, so the button stays where the reader is looking.
    const top = button.current?.getBoundingClientRect().top ?? 0;
    if (!next && top < 80) window.scrollBy({ top: top - 120, behavior: reduced ? "auto" : "smooth" });

    if (!reduced && Math.abs(to - from) > 1) {
      el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
        duration: Math.min(560, 260 + Math.abs(to - from) * 0.25),
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    }
  }

  const clipped = overflows && !expanded;

  return (
    <div>
      <div
        ref={frame}
        className="relative overflow-hidden"
        style={{ maxHeight: clipped ? collapsedHeight : undefined }}
      >
        <div ref={content}>{children}</div>
        {overflows && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent transition-opacity duration-300 ${
              clipped ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>
      {overflows && (
        <button
          ref={button}
          type="button"
          onClick={toggle}
          aria-expanded={expanded}
          className="mt-2 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  );
}
