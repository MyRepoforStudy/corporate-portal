"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const ITEM = "[data-appear]";

/**
 * Cards that rise into place one after another as they come into view. Mark an item inside with `data-appear`
 * (and `style={{ "--reveal-i": index }}` for its turn on the first screen); the look is in globals.css.
 *
 * Without this script the items simply rise when the page loads, like `.reveal`. With it, an item below the window
 * waits, hidden, until the page is scrolled to it; items that come into view together rise in turn. Items added
 * later (a filter changed) rise as they appear. People who asked for reduced motion get everything at once.
 */
export function AppearScope({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const show = (items: HTMLElement[]) => {
      items
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((item, index) => {
          item.style.setProperty("--reveal-i", String(index));
          item.setAttribute("data-in", "");
        });
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement);
        entering.forEach((item) => io.unobserve(item));
        if (entering.length) show(entering);
      },
      { rootMargin: "0px 0px -6% 0px" }
    );

    /** Items already on screen (or above it) keep the animation they started with; the rest wait for the scroll. */
    const take = (items: HTMLElement[], fresh: boolean) => {
      const now: HTMLElement[] = [];
      for (const item of items) {
        if (item.hasAttribute("data-in")) continue;
        if (item.getBoundingClientRect().top < window.innerHeight) now.push(item);
        else io.observe(item);
      }
      if (fresh) show(now);
      else now.forEach((item) => item.setAttribute("data-in", ""));
    };

    take(Array.from(root.querySelectorAll<HTMLElement>(ITEM)), false);
    root.setAttribute("data-animate", "");

    // MutationObserver callbacks run before the next paint, so a new item is never seen hidden for a frame.
    const mo = new MutationObserver((records) => {
      const added: HTMLElement[] = [];
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches(ITEM)) added.push(node);
          added.push(...Array.from(node.querySelectorAll<HTMLElement>(ITEM)));
        });
      }
      if (added.length) take(added, true);
    });
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.removeAttribute("data-animate");
    };
  }, []);

  return (
    <div ref={ref} data-appear-scope="" className={className}>
      {children}
    </div>
  );
}
