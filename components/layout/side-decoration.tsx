import type { CSSProperties } from "react";

// Purely decorative brand mark for the empty margins on very wide screens
// (content itself caps at 1600px for readability - see .page-shell in
// globals.css). Shown only from 1900px up: the marks reach ~160px into the
// page, so on narrower screens they would peek out from behind the cards.
// For the same reason they fade out while a page widens into the margins
// (the org chart, html[data-page-wide]).
// Plays a one-time fade/slide-in on mount (globals.css .mark-enter), then
// stays still - a continuous "breathing" loop was tried earlier and
// explicitly rejected as distracting, so this never repeats or loops.
// Lives in the layout (outside template.tsx), so it only plays once per
// hard page load, not on every client-side navigation.
function Mark({
  side,
  top,
  size,
  rotate,
  delay,
}: {
  side: "left" | "right";
  top: string;
  size: number;
  rotate: number;
  delay: number;
}) {
  return (
    <div
      className="mark-enter absolute rounded-md"
      style={
        {
          [side]: size * 0.4,
          top,
          width: size,
          height: size,
          backgroundColor: "#D80010",
          animationDelay: `${delay}ms`,
          "--mark-rotate": `rotate(${rotate}deg)`,
        } as CSSProperties
      }
    />
  );
}

const MARKS: { top: string; size: number; rotate: number; delay: number }[] = [
  { top: "6%", size: 115, rotate: 18, delay: 0 },
  { top: "34%", size: 72, rotate: -14, delay: 90 },
  { top: "58%", size: 92, rotate: 10, delay: 180 },
  { top: "82%", size: 60, rotate: -20, delay: 270 },
];

/**
 * `left` / `right`: a margin that holds other decoration (the Kok-Tobe tower on the left, the New Year ornaments
 * on both sides - Admin -> Оформление) gives up its marks, so the two never overlap.
 */
export function SideDecoration({ left = true, right = true }: { left?: boolean; right?: boolean }) {
  if (!left && !right) return null;
  return (
    <div aria-hidden="true" className="side-decoration pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden min-[1900px]:block">
      {left && MARKS.map((mark, i) => <Mark key={`l-${i}`} side="left" {...mark} />)}
      {right && MARKS.map((mark, i) => <Mark key={`r-${i}`} side="right" {...mark} />)}
    </div>
  );
}
