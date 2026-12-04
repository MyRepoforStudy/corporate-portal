"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, House, Maximize, Minus, Plus, User, X } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { hasOpenModal } from "@/lib/hooks/use-modal-close";
import {
  createOrgModel,
  levelKey,
  shortName,
  type EntityKey,
  type LevelContent,
  type OrgData,
  type OrgLevel,
  type OrgModel,
} from "@/lib/org-explorer";
import { ChartLayer, cx, type ChartActions } from "./org-explorer-chart";
import { PanelContent, type PanelActions } from "./org-explorer-panel";
import { ExplorerSearch } from "./org-explorer-search";
import { layoutLevel, pairOf, type ChartLayout } from "./org-explorer-layout";
import s from "./org-explorer.module.css";

// The interactive org chart (docs/org-structure.md): one level at a time on a canvas that zooms and pans, a click
// on a card goes a level down with the card travelling to the top, the side panel shows the selected card and
// the tree re-centres in the space the panel leaves. The levels and the facts come from lib/org-explorer.ts.
// The zoom never changes by itself (100% until changed by hand): when the chart needs more room than the page
// gives it, the page widens into its side margins (fitPage below, .page-shell in app/globals.css).

/** Durations of the ТЗ (ms): cards fade 250-350, the selected card moves 350-500, lines are redrawn after them. */
const MOTION = { fade: 230, move: 440, enter: 320, stagger: 38, lines: 420 };
const STILL = { fade: 0, move: 0, enter: 0, stagger: 0, lines: 0 };
type Timings = typeof MOTION;
const EASE = "cubic-bezier(.2,.8,.2,1)";

/** The top of the chart sits this far below the top of the canvas. */
const TOP = 40;
const MIN_SCALE = 0.35;
const MAX_SCALE = 1.8;
/** The side panel: gap to the canvas, default width, narrowest by hand, widest, and what the tree keeps at least. */
const GAP = 16;
const PANEL_MIN = 360;
const PANEL_MANUAL_MIN = 300;
const PANEL_MAX = 640;
const TREE_MIN = 440;

const EMPTY: ReadonlySet<string> = new Set();
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const withKey = (set: ReadonlySet<string>, key: string) => new Set(set).add(key);
const withoutKey = (set: ReadonlySet<string>, key: string) => {
  const next = new Set(set);
  next.delete(key);
  return next;
};

// useLayoutEffect warns when the component is rendered on the server.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A function that keeps its identity across renders but always runs the latest code. */
function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useIsoLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

interface NavOptions {
  /** Cards both levels show (a unit and its head): they travel to their new places. */
  shared?: string[];
  /** Or an element of this level that turns into the card `to` of the next one (a row of a list). */
  from?: HTMLElement | null;
  to?: string;
  /** If the panel shows something the new level does not, it switches to the new level's top card. */
  reselect?: boolean;
  after?: () => void;
}

export interface OrgExplorerStart {
  /** /org-structure/<id>: the unit to open. */
  unitId: string | null;
  /** ?leader=<id>: a leader's level with the blocks they oversee. */
  leaderId: string | null;
  /** ?highlight=<id>: a person to show (from the profile, the header search). */
  highlightId: string | null;
}

/** Ids come from the address bar: only the data's own keys count (not "constructor" and the like). */
const has = (record: object, id: string) => Object.prototype.hasOwnProperty.call(record, id);

/** Whether a person or a unit is in the data. */
const known = (model: OrgModel, key: EntityKey) =>
  has(key.startsWith("p:") ? model.data.people : model.data.units, key.slice(2));

/** The level itself while it is in the data, else the top. */
function validLevel(model: OrgModel, level: OrgLevel): OrgLevel {
  if (level.t === "unit") return has(model.data.units, level.id) ? level : { t: "root" };
  if (level.t === "leader") return has(model.data.people, level.id) && model.isLeader(level.id) ? level : { t: "root" };
  return level;
}

function startState(
  model: OrgModel,
  start: OrgExplorerStart
): { level: OrgLevel; sel: EntityKey | null; pulse: boolean } {
  const { people, units } = model.data;
  if (start.highlightId && has(people, start.highlightId)) {
    const key: EntityKey = `p:${start.highlightId}`;
    return { level: model.targetLevel(key), sel: key, pulse: true };
  }
  if (start.unitId && has(units, start.unitId)) {
    const key: EntityKey = `d:${start.unitId}`;
    const level = model.targetLevel(key);
    return { level, sel: level.t === "root" ? null : key, pulse: false };
  }
  if (start.leaderId && has(people, start.leaderId) && model.isLeader(start.leaderId)) {
    return { level: { t: "leader", id: start.leaderId }, sel: `p:${start.leaderId}`, pulse: false };
  }
  return { level: { t: "root" }, sel: null, pulse: false };
}

export function OrgExplorer({
  data,
  locale,
  dict,
  start,
}: {
  data: OrgData | null;
  locale: Locale;
  dict: Dictionary["orgStructure"];
  start: OrgExplorerStart;
}) {
  if (!data) {
    return (
      <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
        {dict.explorer.empty}
      </p>
    );
  }
  return <Explorer data={data} locale={locale} dict={dict} start={start} />;
}

/** Cards a level brings in, in the order they come: the top, the people box, the row from the middle out. */
function enterOrder(layer: HTMLElement, chart: ChartLayout, content: LevelContent, skip: Set<Element>): HTMLElement[] {
  const byKey = new Map<string, HTMLElement>();
  layer.querySelectorAll<HTMLElement>("[data-node]").forEach((el) => byKey.set(el.dataset.node!, el));
  const order: HTMLElement[] = [];
  const add = (key: string) => {
    const el = byKey.get(key);
    if (el && !skip.has(el)) order.push(el);
  };
  pairOf(content.focus).forEach(add);
  if (!content.staffAfterKids) add("staff");
  chart.nodes
    .filter((node) => node.role === "kid")
    .sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0))
    .forEach((node) => {
      add(node.key);
      if (node.key.startsWith("d:")) {
        add(`h:${node.key.slice(2)}`);
        add(`m:${node.key.slice(2)}`);
      }
    });
  if (content.staffAfterKids) add("staff");
  return order;
}

/** Fade in + slide down for the cards, then the lines draw themselves. Returns when it all ends (ms). */
function animateIn(layer: HTMLElement, chart: ChartLayout, content: LevelContent, skip: Set<Element>, t0: number, T: Timings): number {
  const order = enterOrder(layer, chart, content, skip);
  if (!T.enter) return 0;
  order.forEach((el, i) =>
    el.animate([{ opacity: 0, transform: "translateY(-16px)" }, { opacity: 1, transform: "translateY(0)" }], {
      duration: T.enter,
      delay: t0 + i * T.stagger,
      easing: EASE,
      fill: "backwards",
    })
  );
  const linesAt = t0 + 110;
  layer.querySelectorAll<SVGPathElement>("path[data-link]").forEach((path) =>
    path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: T.lines,
      delay: linesAt,
      easing: "ease-out",
      fill: "backwards",
    })
  );
  return Math.max(t0 + order.length * T.stagger + T.enter, linesAt + T.lines);
}

function Explorer({
  data,
  locale,
  dict,
  start,
}: {
  data: OrgData;
  locale: Locale;
  dict: Dictionary["orgStructure"];
  start: OrgExplorerStart;
}) {
  const t = dict.explorer;
  const model = useMemo(() => createOrgModel(data), [data]);
  const [initial] = useState(() => startState(model, start));

  const [levelState, setLevel] = useState<OrgLevel>(initial.level);
  const [selState, setSel] = useState<EntityKey | null>(initial.sel);
  const [panelOpen, setPanelOpen] = useState(initial.sel !== null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(EMPTY);
  const [closing, setClosing] = useState<ReadonlySet<string>>(EMPTY);
  /** Levels whose box of people shows everyone. */
  const [staffAll, setStaffAll] = useState<ReadonlySet<string>>(EMPTY);
  /** The level whose box keeps drawing everyone while it closes back. */
  const [staffKeep, setStaffKeep] = useState<string | null>(null);
  const [staffAnimate, setStaffAnimate] = useState(false);
  const [manualW, setManualW] = useState<number | null>(null);
  const [autoW, setAutoW] = useState(PANEL_MIN);
  const [wsWidth, setWsWidth] = useState(0);
  const [resizing, setResizing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();

  // A link to this page while it is open can bring fresh data to the same chart: what is gone falls back to the top.
  const level = useMemo(() => validLevel(model, levelState), [model, levelState]);
  const sel = selState && known(model, selState) ? selState : null;
  const lk = levelKey(level);
  const content = useMemo(() => model.content(level), [model, level]);
  const chart = useMemo(
    () => layoutLevel(content, model, { expanded, closing, staffAll: staffAll.has(lk) }),
    [content, model, expanded, closing, staffAll, lk]
  );
  const path = useMemo(() => model.path(level), [model, level]);
  const maxPanelW = Math.max(PANEL_MIN, Math.min(PANEL_MAX, wsWidth - GAP - TREE_MIN));
  const panelW = Math.round(clamp(manualW ?? autoW, manualW !== null ? PANEL_MANUAL_MIN : PANEL_MIN, maxPanelW));

  const wsRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLSpanElement>(null);
  const pwrapRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // The latest state for the code that runs outside of rendering: animations, listeners, timers.
  const live = useRef({ model, level, content, sel, panelOpen, panelW, expanded, staffAll, reduced });
  useIsoLayoutEffect(() => {
    live.current = { model, level, content, sel, panelOpen, panelW, expanded, staffAll, reduced };
  });
  const timings = () => (live.current.reduced ? STILL : MOTION);

  /* ---------- View: zoom, pan, centring in the space the panel leaves ---------- */

  const view = useRef({ s: 1, px: 0, py: 0 });
  const stageSize = useRef({ w: chart.width, h: chart.height });
  const tweenRaf = useRef(0);

  const applyView = useStable(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const v = view.current;
    const tx = (canvas.clientWidth - stageSize.current.w * v.s) / 2 + v.px;
    const ty = TOP + v.py;
    stage.style.transform = `translate(${tx}px,${ty}px) scale(${v.s})`;
    if (zoomRef.current) zoomRef.current.textContent = `${Math.round(v.s * 100)}%`;
  });

  /* The page widens into its side margins when the chart at its zoom needs more room than the page gives it,
     up to the width of the window; the rest is panning. The page (header and content, app/(portal)/layout.tsx)
     is as wide as --page-max + --page-extra (.page-shell in app/globals.css); this sets --page-extra on <html>. */
  const pageExtra = useRef(0);
  const pageMetrics = () => {
    const ws = wsRef.current;
    const shell = ws?.closest<HTMLElement>("[data-page-shell]");
    if (!ws || !shell) return null;
    const root = document.documentElement;
    const base = parseFloat(getComputedStyle(root).getPropertyValue("--page-max")) || 1600;
    // The menu and the paddings around the workspace do not change with the width of the page.
    return { base, window: root.clientWidth, around: shell.clientWidth - ws.clientWidth };
  };
  const fitPage = useStable((scale: number = view.current.s) => {
    const m = pageMetrics();
    if (!m) return;
    const { panelOpen: open, panelW: width } = live.current;
    const need = stageSize.current.w * scale + (open ? GAP + width : 0) + m.around;
    const extra = Math.round(clamp(need - m.base, 0, Math.max(0, m.window - m.base)));
    if (Math.abs(extra - pageExtra.current) < 2) return;
    pageExtra.current = extra;
    const root = document.documentElement;
    root.style.setProperty("--page-extra", `${extra}px`);
    root.toggleAttribute("data-page-wide", extra > 0);
  });
  /** The canvas width once the page and the panel have finished widening, opening, closing or resizing. */
  const finalCanvasW = () => {
    const ws = wsRef.current;
    const canvas = canvasRef.current;
    if (!ws || !canvas) return 0;
    const m = pageMetrics();
    const wsWidthFinal = m ? Math.min(m.base + pageExtra.current, m.window) - m.around : ws.clientWidth;
    const { panelOpen: open, panelW: width } = live.current;
    return wsWidthFinal - (open ? GAP + width : 0) - (canvas.offsetWidth - canvas.clientWidth);
  };
  /** Animates only the given keys of the view. */
  const tween = useStable((to: Partial<{ s: number; px: number; py: number }>, duration: number = 420) => {
    cancelAnimationFrame(tweenRaf.current);
    if (live.current.reduced || !duration) {
      Object.assign(view.current, to);
      applyView();
      return;
    }
    const keys = Object.keys(to) as ("s" | "px" | "py")[];
    const from = Object.fromEntries(keys.map((key) => [key, view.current[key]])) as Record<string, number>;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      for (const key of keys) view.current[key] = from[key] + (to[key]! - from[key]) * e;
      applyView();
      if (k < 1) tweenRaf.current = requestAnimationFrame(step);
    };
    tweenRaf.current = requestAnimationFrame(step);
  });
  const zoomAt = (mx: number, my: number, factor: number) => {
    const cw = canvasRef.current!.clientWidth;
    const v = view.current;
    const s1 = clamp(v.s * factor, MIN_SCALE, MAX_SCALE);
    const tx0 = (cw - stageSize.current.w * v.s) / 2 + v.px;
    const ty0 = TOP + v.py;
    const sx = (mx - tx0) / v.s;
    const sy = (my - ty0) / v.s;
    return { s: s1, px: mx - sx * s1 - (cw - stageSize.current.w * s1) / 2, py: my - sy * s1 - TOP };
  };
  const clampPan = () => {
    const canvas = canvasRef.current!;
    const v = view.current;
    const ex = Math.max(0, (stageSize.current.w * v.s - canvas.clientWidth) / 2) + 160;
    v.px = clamp(v.px, -ex, ex);
    v.py = clamp(v.py, Math.min(0, canvas.clientHeight - TOP - stageSize.current.h * v.s - 24) - 120, 120);
  };
  const zoomBy = (factor: number) => {
    const canvas = canvasRef.current!;
    const to = zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, factor);
    tween(to, 240);
    fitPage(to.s);
  };
  const resetView = () => {
    tween({ s: 1, px: 0, py: 0 }, 420);
    fitPage(1);
  };

  // The canvas follows the page and the panel: it widens with the page and narrows while the panel opens, and
  // the tree re-centres frame by frame.
  useIsoLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const ws = wsRef.current!;
    const onCanvas = new ResizeObserver(() => applyView());
    const onWorkspace = new ResizeObserver(() => setWsWidth(ws.clientWidth));
    const onWindow = () => fitPage();
    onCanvas.observe(canvas);
    onWorkspace.observe(ws);
    window.addEventListener("resize", onWindow);
    setWsWidth(ws.clientWidth);
    return () => {
      onCanvas.disconnect();
      onWorkspace.disconnect();
      window.removeEventListener("resize", onWindow);
      // Other pages keep the usual width.
      const root = document.documentElement;
      root.style.removeProperty("--page-extra");
      root.removeAttribute("data-page-wide");
      root.removeAttribute("data-page-flex");
      pageExtra.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useIsoLayoutEffect(() => {
    stageSize.current = { w: chart.width, h: chart.height };
    fitPage();
    applyView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart.width, chart.height, lk]);

  // The panel makes room for itself by widening the page; while its edge is dragged the page keeps still.
  useIsoLayoutEffect(() => {
    if (!resizing) fitPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen, panelW, resizing]);

  // Ctrl + wheel zooms at the pointer, the wheel alone pans (the page itself does not scroll here).
  useEffect(() => {
    const canvas = canvasRef.current!;
    let settle = 0;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      cancelAnimationFrame(tweenRaf.current);
      const v = view.current;
      if (event.ctrlKey || event.metaKey) {
        const rect = canvas.getBoundingClientRect();
        Object.assign(v, zoomAt(event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.0022)));
        // The page follows the new zoom once the wheel stops, not on every step of it.
        window.clearTimeout(settle);
        settle = window.setTimeout(() => fitPage(), 180);
      } else {
        v.px -= event.shiftKey ? event.deltaY : event.deltaX;
        v.py -= event.shiftKey ? 0 : event.deltaY;
        clampPan();
      }
      applyView();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", onWheel);
      window.clearTimeout(settle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drag = useRef<{ x: number; y: number; px: number; py: number; id: number } | null>(null);
  const moved = useRef(false);
  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    window.setTimeout(() => {
      moved.current = false;
    }, 0);
  };

  /* ---------- Transitions between levels ---------- */

  const engine = useRef<{ busy: boolean; pending: [OrgLevel, NavOptions] | null }>({ busy: false, pending: null });

  const navigate = useStable(async (next: OrgLevel, opt: NavOptions = {}): Promise<void> => {
    const eng = engine.current;
    if (eng.busy) {
      eng.pending = [next, opt];
      return;
    }
    eng.busy = true;
    try {
      const now = live.current;
      if (levelKey(next) === levelKey(now.level)) {
        opt.after?.();
        return;
      }
      const T = timings();
      const old = layerRef.current;
      const nextContent = now.model.content(next);
      const nextChart = layoutLevel(nextContent, now.model, {
        expanded: now.expanded,
        closing: EMPTY,
        staffAll: now.staffAll.has(levelKey(next)),
      });
      const nextKeys = new Set(nextChart.nodes.map((node) => node.key));
      const pairs: { key: string; el: HTMLElement }[] = [];
      for (const key of opt.shared ?? []) {
        const el = old?.querySelector<HTMLElement>(`[data-node="${key}"]`);
        if (el && nextKeys.has(key)) pairs.push({ key, el });
      }
      const from = pairs.length === 0 && opt.from?.isConnected ? opt.from : null;

      // 1. Everything else of the current level fades out.
      if (old) {
        const keep = new Set<Element>(pairs.map((pair) => pair.el));
        pairs.forEach((pair) => (pair.el.style.zIndex = "4"));
        const outs = Array.from(old.children).filter((el) => !keep.has(el));
        if (T.fade) {
          await Promise.all(
            outs.map((el) =>
              el
                .animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.fade, easing: "ease", fill: "forwards" })
                .finished.catch(() => undefined)
            )
          );
        }
      }
      // Measured after the fade: the tree may have been re-centred meanwhile (the panel was opening).
      const flips = pairs.map((pair) => ({ rect: pair.el.getBoundingClientRect(), key: pair.key }));
      if (from && opt.to && nextKeys.has(opt.to)) flips.push({ rect: from.getBoundingClientRect(), key: opt.to });

      // 2. The next level replaces it, centred anew.
      view.current.px = 0;
      view.current.py = 0;
      flushSync(() => {
        setLevel(next);
        setClosing(EMPTY);
        setStaffAnimate(false);
        setStaffKeep(null);
      });
      const layer = layerRef.current;
      if (!layer) return;

      if (opt.reselect) {
        const { sel: selected, panelOpen: open } = live.current;
        if (open && selected && !shownIn(layer, selected)) select(nextContent.focus);
      }

      // 3. The shared cards travel from where they were (shared element transition)...
      const scale = view.current.s;
      const moving = flips.length > 0 && T.move > 0;
      const arrived = new Set<Element>();
      if (moving) {
        for (const flip of flips) {
          const dst = layer.querySelector<HTMLElement>(`[data-node="${flip.key}"]`);
          if (!dst) continue;
          arrived.add(dst);
          const src = flip.rect;
          const to = dst.getBoundingClientRect();
          const same = Math.abs(src.width / to.width - 1) < 0.3 && Math.abs(src.height / to.height - 1) < 0.3;
          const frames = same
            ? [
                {
                  transform: `translate(${(src.left - to.left) / scale}px,${(src.top - to.top) / scale}px) scale(${src.width / to.width},${src.height / to.height})`,
                },
                { transform: "none" },
              ]
            : [
                {
                  opacity: 0,
                  transform: `translate(${(src.left + src.width / 2 - to.left - to.width / 2) / scale}px,${(src.top + src.height / 2 - to.top - to.height / 2) / scale}px) scale(.55)`,
                },
                { opacity: 1, transform: "none" },
              ];
          dst.style.zIndex = "4";
          dst.style.transformOrigin = same ? "0 0" : "50% 50%";
          dst
            .animate(frames, { duration: T.move, easing: EASE })
            .finished.catch(() => undefined)
            .then(() => {
              dst.style.zIndex = "";
              dst.style.transformOrigin = "";
            });
        }
      }
      // 4. ...and the rest comes in below them, the lines drawing themselves.
      const t0 = moving ? T.move * 0.45 : 0;
      const end = animateIn(layer, nextChart, nextContent, arrived, t0, T);
      await wait(Math.max(moving ? T.move : 0, end));
      opt.after?.();
    } finally {
      eng.busy = false;
      const pending = eng.pending;
      eng.pending = null;
      if (pending) void navigate(pending[0], pending[1]);
    }
  });

  /** Whether the level on the canvas shows a card (or a row of a list) for a person or a unit. */
  function shownIn(layer: HTMLElement, key: EntityKey): boolean {
    const id = key.slice(2);
    return key.startsWith("p:")
      ? layer.querySelector(`[data-person="${id}"]`) !== null
      : layer.querySelector(`[data-node="${key}"],[data-mini="${id}"]`) !== null;
  }

  /** Goes to a level, carrying over a card both levels show: the current top back to its place among its
      peers, or a card of this level (or a row of its open list) up to the top. */
  const goTo = useStable((next: OrgLevel, extra: NavOptions = {}) => {
    const now = live.current;
    if (levelKey(next) === levelKey(now.level)) {
      extra.after?.();
      return;
    }
    const trail = now.model.path(now.level);
    const parent = trail[trail.length - 2];
    const focus = now.model.content(next).focus;
    const layer = layerRef.current;
    let opt: NavOptions = {};
    if (parent && levelKey(parent) === levelKey(next)) opt = { shared: pairOf(now.content.focus) };
    else if (layer?.querySelector(`[data-node="${focus}"]`)) opt = { shared: pairOf(focus) };
    else {
      const row = focus.startsWith("d:") ? layer?.querySelector<HTMLElement>(`[data-mini="${focus.slice(2)}"]`) : null;
      if (row) opt = { from: row, to: focus };
    }
    void navigate(next, { ...opt, ...extra });
  });
  /** Back, breadcrumbs: when the panel shows someone the new level does not, it switches to its top card. */
  const goLevel = (next: OrgLevel) => goTo(next, { reselect: true });
  /** Search, links in the panel: select it, go to the level that shows it, bring it into view. */
  const goToEntity = useStable((key: EntityKey, pulse: boolean = true) => {
    select(key);
    goTo(live.current.model.targetLevel(key), { after: () => reveal(key, pulse) });
  });

  /** Brings a card into view (for the canvas width the page and the panel will leave) and makes it pulse twice. */
  const reveal = useStable((key: EntityKey, pulse: boolean) => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!layer || !canvas) return;
    const now = live.current;
    const id = key.slice(2);
    const el = key.startsWith("p:")
      ? layer.querySelector<HTMLElement>(`[data-person="${id}"]`)
      : layer.querySelector<HTMLElement>(`[data-node="${key}"]`);
    if (!el) {
      const nowKey = levelKey(now.level);
      if (key.startsWith("p:") && now.content.staff.includes(id) && !now.staffAll.has(nowKey)) {
        setStaffAll((prev) => withKey(prev, nowKey));
        setStaffAnimate(true);
        window.setTimeout(() => reveal(key, pulse), now.reduced ? 30 : 440);
      }
      return;
    }
    const v = view.current;
    const cw = finalCanvasW();
    const ch = canvas.clientHeight;
    const layerRect = layer.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const x = (rect.left - layerRect.left) / v.s;
    const y = (rect.top - layerRect.top) / v.s;
    const tx = (cw - stageSize.current.w * v.s) / 2 + v.px;
    const ty = TOP + v.py;
    const left = tx + x * v.s;
    const right = left + rect.width;
    const top = ty + y * v.s;
    const bottom = top + rect.height;
    let px = v.px;
    let py = v.py;
    if (left < 16 || right > cw - 16) px += cw / 2 - (left + right) / 2;
    if (top < 16 || bottom > ch - 60) py += ch / 2 - (top + bottom) / 2;
    const travelling = px !== v.px || py !== v.py;
    if (travelling) tween({ px, py }, 460);
    if (pulse && !now.reduced) {
      window.setTimeout(
        () =>
          el.animate([{ boxShadow: "0 0 0 0 rgba(216,0,16,.45)" }, { boxShadow: "0 0 0 16px rgba(216,0,16,0)" }], {
            duration: 950,
            iterations: 2,
            easing: "ease-out",
          }),
        travelling ? 420 : 60
      );
    }
  });

  /* ---------- Selection and the side panel ---------- */

  function select(key: EntityKey) {
    setSel(key);
    setPanelOpen(true);
  }
  const closePanel = () => setPanelOpen(false);
  const toggleSelect = (key: EntityKey) => {
    if (live.current.sel === key && live.current.panelOpen) closePanel();
    else select(key);
  };

  // The width the content asks for: single-line rows (an e-mail, a long name of a unit) are measured in a hidden
  // copy of the panel at the default width, so the visible panel never jumps.
  useIsoLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe || !sel) return;
    let need = PANEL_MIN;
    probe.querySelectorAll<HTMLElement>("[data-nw]").forEach((el) => {
      const over = el.scrollWidth - el.clientWidth;
      if (over > 0) need = Math.max(need, PANEL_MIN + over + 4);
    });
    setAutoW(Math.ceil(need));
  }, [sel, locale, model]);

  useIsoLayoutEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [sel]);

  // The closed panel (and the measuring copy) take no focus and are skipped by screen readers.
  useEffect(() => {
    pwrapRef.current?.toggleAttribute("inert", !panelOpen);
  }, [panelOpen]);
  useEffect(() => {
    probeRef.current?.setAttribute("inert", "");
  }, []);

  const resize = useRef<{ x: number; w: number } | null>(null);

  /* ---------- Cards and the panel ---------- */

  const chartActions = useMemo<ChartActions>(
    () => ({
      node: (key) => onNodeRef.current(key),
      member: (personId) => {
        if (!moved.current && !engine.current.busy) toggleSelectRef.current(`p:${personId}`);
      },
      expand: (unitId) => toggleExpandRef.current(unitId),
      more: () => toggleStaffRef.current(),
      mini: (unitId, from) => onMiniRef.current(unitId, from),
      hot: (key, on) => {
        layerRef.current?.querySelector(`[data-link="${key}"]`)?.toggleAttribute("data-hot", on);
      },
    }),
    []
  );

  const onNode = (key: string) => {
    if (moved.current || engine.current.busy) return;
    const now = live.current;
    const id = key.slice(2);
    if (key.startsWith("h:")) {
      const headKey: EntityKey = `p:${now.model.unit(id).headId}`;
      if (now.content.focus === `d:${id}`) toggleSelect(headKey);
      else {
        select(headKey);
        void navigate({ t: "unit", id }, { shared: pairOf(`d:${id}`) });
      }
      return;
    }
    const entity = key as EntityKey;
    if (key.startsWith("d:")) {
      if (entity === now.content.focus) toggleSelect(entity);
      else {
        select(entity);
        void navigate(now.model.targetLevel(entity), { shared: pairOf(key) });
      }
      return;
    }
    // A person card: the chairman or a leader on the top screen opens their level with the blocks they oversee.
    if (now.level.t === "root" && now.model.isLeader(id)) {
      select(entity);
      void navigate({ t: "leader", id }, { shared: [key] });
      return;
    }
    toggleSelect(entity);
  };
  const onMini = (unitId: string, from: HTMLElement) => {
    if (moved.current || engine.current.busy) return;
    const key: EntityKey = `d:${unitId}`;
    select(key);
    // «Все N подразделений» opens the unit whose list it is: its card is right above.
    if (layerRef.current?.querySelector(`[data-node="${key}"]`)) void navigate({ t: "unit", id: unitId }, { shared: pairOf(key) });
    else void navigate({ t: "unit", id: unitId }, { from, to: key });
  };
  const toggleExpand = (unitId: string) => {
    if (live.current.expanded.has(unitId)) {
      setExpanded((prev) => withoutKey(prev, unitId));
      setClosing((prev) => withKey(prev, unitId));
      window.setTimeout(() => setClosing((prev) => withoutKey(prev, unitId)), live.current.reduced ? 0 : 220);
    } else {
      setExpanded((prev) => withKey(prev, unitId));
      setClosing((prev) => withoutKey(prev, unitId));
    }
  };
  const toggleStaff = () => {
    const key = levelKey(live.current.level);
    if (live.current.staffAll.has(key)) {
      setStaffAll((prev) => withoutKey(prev, key));
      setStaffAnimate(false);
      setStaffKeep(key);
      window.setTimeout(() => setStaffKeep((prev) => (prev === key ? null : prev)), live.current.reduced ? 0 : 420);
    } else {
      setStaffAll((prev) => withKey(prev, key));
      setStaffAnimate(true);
    }
  };
  const onNodeRef = useRef(onNode);
  const onMiniRef = useRef(onMini);
  const toggleSelectRef = useRef(toggleSelect);
  const toggleExpandRef = useRef(toggleExpand);
  const toggleStaffRef = useRef(toggleStaff);
  useIsoLayoutEffect(() => {
    onNodeRef.current = onNode;
    onMiniRef.current = onMini;
    toggleSelectRef.current = toggleSelect;
    toggleExpandRef.current = toggleExpand;
    toggleStaffRef.current = toggleStaff;
  });

  const panelActions = useMemo<PanelActions>(
    () => ({
      go: (key) => {
        if (!engine.current.busy) goToEntity(key, true);
      },
      level: (next, selectKey) => {
        if (engine.current.busy) return;
        if (selectKey) {
          select(selectKey);
          goTo(next);
        } else goLevel(next);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const expandable = content.kids.filter((key) => key.startsWith("d:") && model.unit(key.slice(2)).childIds.length > 0).map((key) => key.slice(2));
  const allOpen = expandable.length > 0 && expandable.every((id) => expanded.has(id));
  const toggleAll = () => {
    for (const id of expandable) if (expanded.has(id) === allOpen) toggleExpand(id);
  };

  /* ---------- Keys, the address bar, the first appearance ---------- */

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.key === "Escape" && live.current.panelOpen && !hasOpenModal() && !target?.closest("[data-search]")) {
        setPanelOpen(false);
      }
      const typing = target?.closest("input, textarea, select, [contenteditable='true']");
      if (event.key === "/" && !typing && !hasOpenModal()) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The address follows the level (no new history entry): a reload or a shared link opens the same place.
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const address = query ? `${pathname}?${query}` : pathname;
  const written = useRef(address);
  const syncedLevel = useRef(lk);
  useEffect(() => {
    if (syncedLevel.current === lk) return;
    syncedLevel.current = lk;
    const url =
      level.t === "unit" ? `/org-structure/${level.id}` : level.t === "leader" ? `/org-structure?leader=${level.id}` : "/org-structure";
    written.current = url;
    window.history.replaceState(null, "", url);
  }, [lk, level]);
  // A link to this page while it is open (the header search, «Оргструктура» in the menu) may keep the page as it
  // is and only change the address: the chart goes there itself.
  useEffect(() => {
    if (address === written.current) return;
    written.current = address;
    const prefix = "/org-structure/";
    const next = startState(live.current.model, {
      unitId: pathname.startsWith(prefix) ? decodeURIComponent(pathname.slice(prefix.length)) : null,
      leaderId: searchParams.get("leader"),
      highlightId: searchParams.get("highlight"),
    });
    const key = next.sel;
    if (key) {
      select(key);
      goTo(next.level, { after: () => reveal(key, next.pulse) });
    } else {
      setPanelOpen(false);
      goTo(next.level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  useIsoLayoutEffect(() => {
    applyView();
    setReady(true);
    const layer = layerRef.current;
    const reducedNow = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const end = layer ? animateIn(layer, chart, content, new Set(), 0, reducedNow ? STILL : MOTION) : 0;
    if (initial.sel && initial.pulse) {
      const key = initial.sel;
      window.setTimeout(() => reveal(key, true), end + 60);
    }
    // The page opens already as wide as the chart needs; from then on it widens and narrows smoothly.
    const flex = requestAnimationFrame(() => document.documentElement.setAttribute("data-page-flex", ""));
    return () => cancelAnimationFrame(flex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Markup ---------- */

  const crumbLabel = (item: OrgLevel) => {
    if (item.t === "root") {
      return (
        <>
          <House aria-hidden="true" />
          <span>{model.root.name}</span>
        </>
      );
    }
    if (item.t === "leader") {
      const person = model.person(item.id);
      return (
        <>
          <User aria-hidden="true" />
          <span title={`${person.name} — ${person.position}`}>{shortName(person.name)}</span>
        </>
      );
    }
    return <span title={model.unit(item.id).name}>{model.unit(item.id).name}</span>;
  };

  const selected = panelOpen ? sel : null;
  const staffTitle = level.t === "unit" ? t.staffTitle : model.root.name;

  return (
    <div className={s.explorer}>
      <div className={s.bar}>
        <ExplorerSearch ref={searchRef} model={model} dict={t} onChoose={(key) => goToEntity(key, true)} />
        <div className={s.spacer} />
        {expandable.length > 0 && (
          <button type="button" className={s.btn} onClick={toggleAll}>
            {allOpen ? <ChevronsDownUp aria-hidden="true" /> : <ChevronsUpDown aria-hidden="true" />}
            {allOpen ? t.collapseAll : t.expandAll}
          </button>
        )}
      </div>

      <nav className={s.nav} aria-label={t.pathLabel}>
        {path.length > 1 && (
          <button type="button" className={s.btn} onClick={() => !engine.current.busy && goLevel(path[path.length - 2])}>
            <ArrowLeft aria-hidden="true" />
            {t.back}
          </button>
        )}
        <ol className={s.crumbs}>
          {path.map((item, i) => (
            <li key={levelKey(item)}>
              {i > 0 && <ChevronRight className={s.sep} aria-hidden="true" />}
              {i === path.length - 1 ? (
                <span className={cx(s.crumb, s.crumbCurrent)} aria-current="page">
                  {crumbLabel(item)}
                </span>
              ) : (
                <button type="button" className={s.crumb} onClick={() => !engine.current.busy && goLevel(item)}>
                  {crumbLabel(item)}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className={s.ws} ref={wsRef}>
        <section
          ref={canvasRef}
          className={cx(s.canvas, dragging && s.dragging)}
          tabIndex={0}
          aria-label={t.canvasLabel}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            if ((event.target as Element).closest(`button, a, input, .${s.card}, .${s.zoom}`)) return;
            drag.current = { x: event.clientX, y: event.clientY, px: view.current.px, py: view.current.py, id: event.pointerId };
            moved.current = false;
          }}
          onPointerMove={(event) => {
            const d = drag.current;
            if (!d) return;
            const dx = event.clientX - d.x;
            const dy = event.clientY - d.y;
            if (!moved.current && Math.hypot(dx, dy) < 4) return;
            if (!moved.current) {
              moved.current = true;
              canvasRef.current?.setPointerCapture(d.id);
              setDragging(true);
              cancelAnimationFrame(tweenRaf.current);
            }
            view.current.px = d.px + dx;
            view.current.py = d.py + dy;
            clampPan();
            applyView();
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === "+" || event.key === "=") zoomBy(1.2);
            else if (event.key === "-") zoomBy(1 / 1.2);
            else if (event.key === "0") resetView();
            else if (event.key.startsWith("Arrow")) {
              const step = 48;
              view.current.px += event.key === "ArrowLeft" ? step : event.key === "ArrowRight" ? -step : 0;
              view.current.py += event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
              clampPan();
              applyView();
              event.preventDefault();
            }
          }}
        >
          <div className={s.viewport}>
            <div ref={stageRef} className={s.stage} style={ready ? undefined : { visibility: "hidden" }}>
              <ChartLayer
                key={lk}
                ref={layerRef}
                model={model}
                content={content}
                chart={chart}
                staffTitle={staffTitle}
                selected={selected}
                expanded={expanded}
                staffEverything={staffAll.has(lk) || staffKeep === lk}
                staffAnimate={staffAnimate}
                actions={chartActions}
                locale={locale}
                dict={t}
                modalDict={dict.employeeModal}
              />
            </div>
          </div>
          <div className={s.hint}>{t.hint}</div>
          <div className={s.zoom} role="group" aria-label={t.zoomLabel}>
            <button type="button" className={s.iconBtn} aria-label={t.zoomOut} title={t.zoomOut} onClick={() => zoomBy(1 / 1.2)}>
              <Minus aria-hidden="true" />
            </button>
            <span className={s.zoomValue} ref={zoomRef}>
              100%
            </span>
            <button type="button" className={s.iconBtn} aria-label={t.zoomIn} title={t.zoomIn} onClick={() => zoomBy(1.2)}>
              <Plus aria-hidden="true" />
            </button>
            <span className={s.zoomDivider} aria-hidden="true" />
            <button type="button" className={s.iconBtn} aria-label={t.zoomReset} title={t.zoomReset} onClick={resetView}>
              <Maximize aria-hidden="true" />
            </button>
          </div>
        </section>

        <div
          ref={pwrapRef}
          className={cx(s.panelWrap, panelOpen && s.open, resizing && cx(s.resizing, s.noAnim))}
          style={{ width: panelOpen ? GAP + panelW : 0 }}
        >
          <div
            className={s.resizer}
            role="separator"
            aria-orientation="vertical"
            aria-label={t.resizerLabel}
            aria-valuenow={panelW}
            aria-valuemin={PANEL_MANUAL_MIN}
            aria-valuemax={maxPanelW}
            tabIndex={0}
            title={t.resizerHint}
            onPointerDown={(event) => {
              if (!panelOpen) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              resize.current = { x: event.clientX, w: panelW };
              setResizing(true);
            }}
            onPointerMove={(event) => {
              const r = resize.current;
              if (!r) return;
              setManualW(clamp(r.w + (r.x - event.clientX), PANEL_MANUAL_MIN, maxPanelW));
            }}
            onPointerUp={() => {
              resize.current = null;
              setResizing(false);
            }}
            onPointerCancel={() => {
              resize.current = null;
              setResizing(false);
            }}
            onDoubleClick={() => setManualW(null)}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                setManualW(clamp(panelW + (event.key === "ArrowLeft" ? 24 : -24), PANEL_MANUAL_MIN, maxPanelW));
                event.preventDefault();
              } else if (event.key === "Enter" || event.key === "Home") {
                setManualW(null);
                event.preventDefault();
              }
            }}
          />
          <aside className={s.panel} style={{ width: panelW }} aria-label={t.panelLabel} id="org-side-panel">
            <div className={s.panelHead}>
              <span className={s.panelKind}>{sel?.startsWith("d:") ? t.kindUnit : t.kindPerson}</span>
              <button type="button" className={cx(s.iconBtn, s.panelClose)} aria-label={t.panelClose} title={t.panelCloseHint} onClick={closePanel}>
                <X aria-hidden="true" />
              </button>
            </div>
            <div className={s.panelBody} ref={bodyRef}>
              {sel && (
                <PanelContent
                  key={sel}
                  model={model}
                  entity={sel}
                  actions={panelActions}
                  locale={locale}
                  dict={t}
                  modalDict={dict.employeeModal}
                />
              )}
            </div>
          </aside>
        </div>
      </div>

      <div ref={probeRef} className={cx(s.panel, s.probe)} style={{ width: PANEL_MIN }} aria-hidden="true">
        <div className={s.panelBody}>
          {sel && (
            <PanelContent
              key={sel}
              model={model}
              entity={sel}
              actions={panelActions}
              locale={locale}
              dict={t}
              modalDict={dict.employeeModal}
              probe
            />
          )}
        </div>
      </div>
    </div>
  );
}
