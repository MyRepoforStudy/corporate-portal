import type { CSSProperties } from "react";
import type { PortalLayers } from "@/lib/appearance";

// The decoration of the portal that Admin -> Оформление switches: a soft glow, the Almaty mountains, the Kok-Tobe
// TV tower, snow, and from the New Year set the spruces and the lights of the tower (the garland and the ornaments
// hang from the header: components/layout/new-year-hang.tsx).
// Pure markup (no state, no scripts); the look and the motion are in globals.css ("Portal background").
// Two layers that never take a click:
//   - back: glow, mountains, tower, spruces - behind the page (above the white canvas, below the cards);
//   - snow: falls over the page, under menus, dialogs and toasts.
// `contained` fits the layers into a parent that is `relative overflow-hidden` (the preview in the admin)
// instead of the whole window.

/** The colors of every string of lights: brand red, gold, green, warm white, blue. */
export const LIGHT_COLORS = ["#d80010", "#f2b632", "#2f9e5b", "#fff1bf", "#3b82c4"] as const;

// --- snow ---------------------------------------------------------------------------

/** Small deterministic generator: the flakes are the same on every render (no random markup, no jumps). */
function seeded(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Flake {
  left: number;
  size: number;
  alpha: number;
  seconds: number;
  delay: number;
  dx: number;
}

const FLAKES: Flake[] = (() => {
  const random = seeded(2611);
  return Array.from({ length: 46 }, (_, i) => {
    const depth = i % 3; // 0: far (small, slow), 1: middle, 2: near (bigger, faster)
    const seconds = [20, 13, 8][depth] + random() * 5;
    return {
      left: Math.round(random() * 990) / 10,
      size: [2, 3, 5][depth],
      alpha: [0.5, 0.65, 0.85][depth],
      seconds: Math.round(seconds * 10) / 10,
      delay: -Math.round(random() * seconds * 10) / 10,
      dx: Math.round((random() - 0.5) * 90),
    };
  });
})();

// --- mountains ----------------------------------------------------------------------
// Drawn in a 1440 x 400 box and stretched over the window width.

type Point = [number, number];

const FAR_RIDGE: Point[] = [
  [0, 250], [70, 205], [140, 232], [230, 140], [300, 188], [385, 112], [455, 170], [545, 88], [615, 158], [705, 104],
  [790, 182], [885, 64], [965, 148], [1045, 98], [1125, 172], [1215, 114], [1290, 166], [1365, 130], [1440, 186],
];

const MID_RIDGE: Point[] = [
  [0, 322], [100, 284], [190, 314], [290, 252], [380, 302], [470, 270], [560, 308], [670, 242], [760, 298], [850, 258],
  [960, 304], [1070, 248], [1170, 304], [1270, 268], [1360, 304], [1440, 280],
];

const NEAR_FOOTHILLS =
  "M0 352 C120 326 240 346 360 334 C480 322 600 350 720 338 C840 326 960 348 1080 336 C1200 324 1320 346 1440 332 L1440 400 L0 400 Z";

const round = (n: number) => Math.round(n * 10) / 10;

/** A closed silhouette: the ridge line, then down to the bottom edge of the box. */
function ridgePath(points: Point[]): string {
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  const last = points[points.length - 1];
  return `${line} L${last[0]} 400 L${points[0][0]} 400 Z`;
}

/**
 * Snow caps on the high peaks: the part of the peak above a jagged "snow line". Its sides follow the ridge
 * lines exactly, so a cap never sticks out of the mountain.
 */
function snowCaps(points: Point[], highest: number): string {
  const caps: string[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const [lx, ly] = points[i - 1];
    const [rx, ry] = points[i + 1];
    if (py >= highest || py >= ly || py >= ry) continue;
    const depth = Math.min(30 + (highest - py) * 0.45, ly - py - 4, ry - py - 4);
    const edge = (below: number): [number, number] => [
      px + (lx - px) * (below / (ly - py)),
      px + (rx - px) * (below / (ry - py)),
    ];
    const at = (fraction: number, share: number): string => {
      const [left, right] = edge(depth * share);
      return `L${round(left + (right - left) * fraction)} ${round(py + depth * share)}`;
    };
    const [left, right] = edge(depth);
    caps.push(
      `M${px} ${py} L${round(left)} ${round(py + depth)} ${at(0.22, 0.6)} ${at(0.4, 0.98)} ${at(0.58, 0.62)} ${at(0.78, 1)} L${round(right)} ${round(py + depth)} Z`
    );
  }
  return caps.join(" ");
}

const FAR_PATH = ridgePath(FAR_RIDGE);
const FAR_CAPS = snowCaps(FAR_RIDGE, 130);
const MID_PATH = ridgePath(MID_RIDGE);

/** The same mountains for other pictures (the chapter covers of «О нас»), in the 1440 x 400 box. */
export const MOUNTAIN_PATHS = { far: FAR_PATH, caps: FAR_CAPS, mid: MID_PATH, near: NEAR_FOOTHILLS } as const;

function Mountain({ layer, children }: { layer: "far" | "mid" | "near"; children: React.ReactNode }) {
  return (
    <svg className={`mtn mtn--${layer}`} viewBox="0 0 1440 400" preserveAspectRatio="none" focusable="false">
      {children}
    </svg>
  );
}

// --- the Kok-Tobe TV tower ----------------------------------------------------------------------
// Drawn after a photo, in a 160 x 420 box: base at y 368, tip at y 20 (348 units). A slender tube on a wider
// base, a broad ring platform at 46% of the height, a drum at 65%, then the red-and-white antenna (the top third).
// Stands on its hill; it does not move, only the red beacon on the tip blinks.

/** Red bands of the antenna, bottom-wide: [y, width]. */
const ANTENNA_STRIPES: [number, number][] = Array.from({ length: 8 }, (_, i) => {
  const y = 22 + i * 13.2;
  return [y, round(1.1 + 1.2 * ((y - 20) / 112))];
});

/** New Year lights on the tower: [x, y] on the rims of the platform and the drum and along the shaft. */
const TOWER_LIGHTS: [number, number][] = [
  [68.5, 202], [74, 202], [80, 202], [86, 202], [91.5, 202],
  [72, 133.2], [77.3, 133.2], [82.7, 133.2], [88, 133.2],
  [74.6, 228], [85.4, 244], [74.4, 270], [85.6, 290], [74.2, 312], [85.8, 330],
  [75.2, 160], [84.8, 182],
];

function KokTobeTower({ lights }: { lights: boolean }) {
  return (
    <svg className="kt" viewBox="0 0 160 420" focusable="false">
      <path className="kt-hill" d="M0 420 L0 388 C28 374 54 366 80 366 C106 366 132 374 160 388 L160 420 Z" />
      <g className="kt-body">
        {/* base, collar, lower shaft and its band */}
        <rect x="71.3" y="341.9" width="17.4" height="26.6" rx="1.2" />
        <rect x="72" y="338.4" width="16" height="3.6" />
        <rect x="74.8" y="213.5" width="10.4" height="125.5" />
        <rect x="74.1" y="254.2" width="11.8" height="3.5" />
        {/* the broad ring platform */}
        <path d="M73 214.2 L67.3 207.5 L67.3 202.9 L92.7 202.9 L92.7 207.5 L87 214.2 Z" />
        <rect x="66.6" y="200.8" width="26.8" height="2.2" />
        {/* upper shaft, its ring, the drum */}
        <rect x="75.5" y="148" width="9" height="53.5" />
        <rect x="73.75" y="170.1" width="12.5" height="2.6" />
        <path d="M76.5 148.4 L70.6 143.6 L70.6 134.2 L89.4 134.2 L89.4 143.6 L83.5 148.4 Z" />
        <rect x="70.2" y="132.1" width="19.6" height="2.2" />
        {/* antenna with its small platforms */}
        <path d="M78.8 132.1 L79.5 20 L80.5 20 L81.2 132.1 Z" />
        <rect x="77.5" y="100.4" width="5" height="1.4" />
        <rect x="77.75" y="72.9" width="4.5" height="1.4" />
        <rect x="78" y="43.7" width="4" height="1.4" />
      </g>
      <rect className="kt-band" x="68" y="204.4" width="24" height="1.8" />
      <rect className="kt-band" x="71.2" y="138" width="17.6" height="2" />
      <g className="kt-stripe">
        {ANTENNA_STRIPES.map(([y, width]) => (
          <rect key={y} x={round(80 - width / 2)} y={round(y)} width={width} height="6.6" />
        ))}
      </g>
      {lights &&
        TOWER_LIGHTS.map(([x, y], i) => (
          <circle
            key={`${x}-${y}`}
            className="ny-light"
            cx={x}
            cy={y}
            r="1.7"
            style={{ "--c": LIGHT_COLORS[i % LIGHT_COLORS.length], "--d": `${-((i * 0.53) % 1.8)}s` } as CSSProperties}
          />
        ))}
      <circle className="kt-beacon" cx="80" cy="19" r="2.2" />
    </svg>
  );
}

// --- spruces (New Year) -----------------------------------------------------------------------------
// One snowy spruce in a 60 x 100 box, four tiers; the trees differ only in size, place and the order of the lights.

const SPRUCE_TIERS = [0, 1, 2, 3].map((k) => {
  const top = 6 + k * 19;
  const bottom = top + 32;
  const half = 9 + 6.5 * k;
  return { top, bottom, half };
});

const SPRUCE_NEEDLES = SPRUCE_TIERS.map(({ top, bottom, half }) => `M30 ${top} L${30 - half} ${bottom} L${30 + half} ${bottom} Z`).join(" ");

const SPRUCE_SNOW =
  SPRUCE_TIERS.map(
    ({ bottom, half }) =>
      `M${30 - half} ${bottom} Q${round(30 - half / 2)} ${bottom - 4.5} 30 ${bottom - 2.5} Q${round(30 + half / 2)} ${bottom - 4.5} ${30 + half} ${bottom} Z`
  ).join(" ") + " M30 6 L26.4 12.5 L33.6 12.5 Z";

/** Lights on a spruce: two per lower tier, one near the top. */
const SPRUCE_LIGHTS: [number, number][] = [
  [30, 26],
  ...SPRUCE_TIERS.slice(1).flatMap(({ bottom, half }, k): [number, number][] => [
    [round(30 - half * (0.42 + 0.08 * k)), bottom - 7],
    [round(30 + half * (0.38 + 0.1 * k)), bottom - 9],
  ]),
];

/** Where the spruces stand: [left in % of the width, size]. Groups at the sides, a few between them. */
const SPRUCES: [number, number][] = [
  [1.5, 0.9], [4, 0.7], [10, 0.8], [12.6, 0.6],
  [24, 0.55], [37, 0.65], [52, 0.5], [66, 0.6],
  [79, 0.7], [84, 0.9], [87.6, 1.1], [90.8, 0.8], [94, 1], [97.6, 0.75],
];

function Spruces() {
  return (
    <div className="spruces">
      {SPRUCES.map(([left, size], t) => (
        <svg
          key={left}
          className="spruce"
          viewBox="0 0 60 100"
          focusable="false"
          style={{ left: `${left}%`, "--s": size } as CSSProperties}
        >
          <rect className="spruce-trunk" x="27" y="92" width="6" height="8" />
          <path className="spruce-needles" d={SPRUCE_NEEDLES} />
          <path className="spruce-snow" d={SPRUCE_SNOW} />
          {SPRUCE_LIGHTS.map(([x, y], i) => (
            <circle
              key={i}
              className="ny-light"
              cx={x}
              cy={y}
              r="2.1"
              style={
                {
                  "--c": LIGHT_COLORS[(t + i) % LIGHT_COLORS.length],
                  "--d": `${-(((t * 0.7 + i * 0.45) % 1.8))}s`,
                } as CSSProperties
              }
            />
          ))}
        </svg>
      ))}
    </div>
  );
}

export function PortalBackground({ layers, contained = false }: { layers: PortalLayers; contained?: boolean }) {
  const mode = contained ? " is-contained" : "";
  const back = layers.glow || layers.mountains || layers.tower || layers.spruces;

  return (
    <>
      {back && (
        <div aria-hidden="true" className={`portal-bg portal-bg--back${mode}`}>
          {layers.glow && (
            <>
              <div className="glow-blob glow-blob--red" />
              <div className="glow-blob glow-blob--warm" />
              <div className="glow-blob glow-blob--violet" />
            </>
          )}
          {layers.mountains && (
            <>
              <Mountain layer="far">
                <path className="ridge" d={FAR_PATH} />
                <path className="caps" d={FAR_CAPS} />
              </Mountain>
              <Mountain layer="mid">
                <path className="ridge" d={MID_PATH} />
              </Mountain>
              <Mountain layer="near">
                <path className="ridge" d={NEAR_FOOTHILLS} />
              </Mountain>
            </>
          )}
          {layers.tower && <KokTobeTower lights={layers.towerLights} />}
          {layers.spruces && <Spruces />}
        </div>
      )}
      {layers.snow && (
        <div aria-hidden="true" className={`portal-bg portal-bg--snow${mode}`}>
          {FLAKES.map((flake, i) => (
            <span
              key={i}
              className="flake"
              style={
                {
                  left: `${flake.left}%`,
                  width: flake.size,
                  height: flake.size,
                  "--a": flake.alpha,
                  "--t": `${flake.seconds}s`,
                  "--d": `${flake.delay}s`,
                  "--dx": `${flake.dx}px`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
