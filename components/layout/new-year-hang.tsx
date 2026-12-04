import type { CSSProperties } from "react";
import { LIGHT_COLORS } from "@/components/layout/portal-background";

// New Year decoration that hangs from the bottom edge of the header (Admin -> Оформление -> «Новогоднее»):
// a string of lights across the whole window and tree ornaments in the side margins. It sits in a `relative`
// wrapper around the header (app/(portal)/layout.tsx), so it scrolls away with the header instead of covering
// the text. Never takes a click; under menus, dialogs and toasts. Look and motion: globals.css ("New Year").
// `contained` is the preview of the admin page (relative to its fake header there).

/** One swag of the garland, 150 x 30: the wire sags between two points, three bulbs hang from it. */
const SWAG_WIDTH = 150;
/** Enough swags for a 3000 px wide window; the rest is cut off. */
const SWAGS = 20;
const BULB_T = [0.17, 0.5, 0.83];
/** Height of the wire at t (0..1) along the swag: from 3 at the ends to 13 in the middle. */
const wireY = (t: number) => 3 + 40 * t * (1 - t);

function Swag({ index }: { index: number }) {
  return (
    <svg className="ny-swag" viewBox={`0 0 ${SWAG_WIDTH} 30`} focusable="false">
      <path className="ny-wire" d={`M0 3 Q${SWAG_WIDTH / 2} 23 ${SWAG_WIDTH} 3`} />
      {BULB_T.map((t, j) => {
        const n = index * BULB_T.length + j;
        const x = SWAG_WIDTH * t;
        const y = wireY(t);
        return (
          <g key={j}>
            <rect className="ny-socket" x={x - 1.7} y={y - 1} width="3.4" height="3.2" rx="0.6" />
            <ellipse
              className="ny-bulb"
              cx={x}
              cy={y + 6.2}
              rx="3.3"
              ry="4.6"
              style={{ "--c": LIGHT_COLORS[n % LIGHT_COLORS.length], "--d": `${-((n * 0.37) % 1.8)}s` } as CSSProperties}
            />
          </g>
        );
      })}
    </svg>
  );
}

interface Bauble {
  /** Offset from the middle of the margin, px. */
  x: number;
  /** Length of the thread, px. */
  thread: number;
  size: number;
  color: string;
}

const LEFT_BAUBLES: Bauble[] = [
  { x: -28, thread: 46, size: 26, color: "#d80010" },
  { x: 4, thread: 96, size: 32, color: "#f2b632" },
  { x: 32, thread: 26, size: 22, color: "#2f9e5b" },
];

const RIGHT_BAUBLES: Bauble[] = [
  { x: -30, thread: 70, size: 28, color: "#2f9e5b" },
  { x: -2, thread: 24, size: 24, color: "#d80010" },
  { x: 28, thread: 112, size: 30, color: "#f2b632" },
];

function Baubles({ side, items }: { side: "left" | "right"; items: Bauble[] }) {
  return (
    <div className={`ny-baubles ny-baubles--${side}`}>
      {items.map((item, i) => (
        <span
          key={i}
          className="ny-bauble"
          style={
            {
              "--x": `${item.x}px`,
              "--len": `${item.thread}px`,
              "--size": `${item.size}px`,
              "--c": item.color,
              "--d": `${-(i * 1.3 + (side === "right" ? 0.7 : 0))}s`,
            } as CSSProperties
          }
        >
          <span className="ny-thread" />
          <span className="ny-cap" />
          <span className="ny-ball" />
        </span>
      ))}
    </div>
  );
}

export function NewYearHang({
  garland,
  baubles,
  contained = false,
}: {
  garland: boolean;
  baubles: boolean;
  contained?: boolean;
}) {
  if (!garland && !baubles) return null;
  return (
    <div aria-hidden="true" className={`ny-hang${contained ? " is-contained" : ""}`}>
      {garland && (
        <div className="ny-garland">
          {Array.from({ length: SWAGS }, (_, i) => (
            <Swag key={i} index={i} />
          ))}
        </div>
      )}
      {baubles && (
        <>
          <Baubles side="left" items={LEFT_BAUBLES} />
          <Baubles side="right" items={RIGHT_BAUBLES} />
        </>
      )}
    </div>
  );
}
