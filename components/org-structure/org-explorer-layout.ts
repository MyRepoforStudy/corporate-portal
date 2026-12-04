import type { EntityKey, LevelContent, OrgModel } from "@/lib/org-explorer";

// Where the cards of one level of the chart go (stage coordinates, px at 100%). Pure: the same content and state
// always give the same picture, so the chart can work out the next level before it draws it.

export const CARD_W = 252;
export const PERSON_H = 124;
export const UNIT_H = 104;
export const HEAD_H = 68;
const HEAD_GAP = 18;
const COL_GAP = 24;
const MARGIN = 56;
/** The least room at each side of the widest row when the rows have to wrap to the canvas: the chart's own margin
    may shrink to it. The edges of the canvas fade over 28px (.viewport in org-explorer.module.css). */
const FIT_SIDE = 32;
const ROW_GAP = 76;
const STAFF_GAP = 44;
export const STAFF_CARD_W = 252;
export const STAFF_CARD_H = 68;
export const STAFF_CARD_GAP = 10;
/** People shown in the box of a unit before «Показать всех». */
export const STAFF_CAP = 9;
const MINI_ROW = 30;
/** Rows of the list of sub-units under a card before «Все N подразделений». */
export const MINI_MAX = 6;

export type NodeRole = "focus" | "kid" | "head" | "mini" | "staff";

export interface ChartNode {
  /** "p:<person>", "d:<unit>", "h:<unit>" (its head), "m:<unit>" (its list of sub-units) or "staff". */
  key: string;
  role: NodeRole;
  x: number;
  y: number;
  w: number;
  h: number;
  /** head, mini: the unit they belong to. */
  unitId?: string;
  /** head: under the card at the top of the level. */
  top?: boolean;
  /** kid: distance from the middle of its row (+3 a row): the order the cards come in. */
  dist?: number;
  /** staff: columns and how many entries are drawn. */
  cols?: number;
  shown?: number;
  /** mini: closing - still drawn while it fades, but takes no room. */
  closing?: boolean;
}

export interface ChartLink {
  /** The node the line leads to. */
  key: string;
  d: string;
}

export interface ChartLayout {
  width: number;
  height: number;
  nodes: ChartNode[];
  links: ChartLink[];
}

export interface LayoutState {
  /** Units whose list of sub-units is open under their card. */
  expanded: ReadonlySet<string>;
  /** Units whose list is fading out. */
  closing: ReadonlySet<string>;
  /** The box of people shows everyone, not the first STAFF_CAP. */
  staffAll: boolean;
  /** The room the chart has (px, the width of the canvas): the rows of cards and the box of people wrap so that
      they fit in it with FIT_SIDE at each side. Leave it out for no limit. */
  maxWidth?: number;
}

export const miniListHeight = (count: number) =>
  14 + Math.min(count, MINI_MAX) * MINI_ROW + (count > MINI_MAX ? MINI_ROW : 0);

/** The two cards of a unit that travel together between levels: the unit and its head. */
export const pairOf = (key: string): string[] => (key.startsWith("d:") ? [key, `h:${key.slice(2)}`] : [key]);

/** A line from the trunk down to the bus of a row and on to a card, with rounded corners. */
function elbow(x0: number, y0: number, bus: number, x1: number, y1: number): string {
  if (Math.abs(x1 - x0) < 0.5) return `M${x0},${y0} L${x0},${bus} L${x1},${bus} L${x1},${y1}`;
  const r = Math.min(12, Math.abs(x1 - x0) / 2);
  const dir = x1 > x0 ? 1 : -1;
  return `M${x0},${y0} L${x0},${bus - r} Q${x0},${bus} ${x0 + dir * r},${bus} L${x1 - dir * r},${bus} Q${x1},${bus} ${x1},${bus + r} L${x1},${y1}`;
}

export function layoutLevel(content: LevelContent, model: OrgModel, state: LayoutState): ChartLayout {
  const nodes: ChartNode[] = [];
  const links: ChartLink[] = [];

  /** A person card, or a unit card with its head on a card below and (when open) its list under the head. */
  const column = (key: EntityKey, x: number, y: number, top: boolean): number => {
    const role: NodeRole = top ? "focus" : "kid";
    if (key.startsWith("p:")) {
      nodes.push({ key, role, x, y, w: CARD_W, h: PERSON_H });
      return PERSON_H;
    }
    const unitId = key.slice(2);
    const unit = model.unit(unitId);
    nodes.push({ key, role, x, y, w: CARD_W, h: UNIT_H });
    let bottom = y + UNIT_H;
    if (unit.headId) {
      const headTop = bottom + HEAD_GAP;
      nodes.push({ key: `h:${unitId}`, role: "head", x, y: headTop, w: CARD_W, h: HEAD_H, unitId, top });
      links.push({ key: `h:${unitId}`, d: `M${x + CARD_W / 2},${bottom} L${x + CARD_W / 2},${headTop}` });
      bottom = headTop + HEAD_H;
    }
    const open = state.expanded.has(unitId);
    if (!top && unit.childIds.length > 0 && (open || state.closing.has(unitId))) {
      const h = miniListHeight(unit.childIds.length);
      nodes.push({ key: `m:${unitId}`, role: "mini", x, y: bottom, w: CARD_W, h, unitId, closing: !open });
      if (open) bottom += h;
    }
    return bottom - y;
  };

  const kids = content.kids;
  // Up to five cards make one row, more go four to a row - unless the room is narrower: then the rows wrap to
  // what fits, evened out (five cards where four would fit make 3 + 2, not 4 + 1).
  const room = (state.maxWidth ?? Infinity) - 2 * FIT_SIDE;
  const fit = Math.max(1, Math.floor((room + COL_GAP) / (CARD_W + COL_GAP)));
  let cols = kids.length <= 5 ? kids.length : 4;
  if (cols > fit) cols = Math.ceil(kids.length / Math.ceil(kids.length / fit));
  const rows = cols ? Math.ceil(kids.length / cols) : 0;
  const rowWidth = cols ? cols * CARD_W + (cols - 1) * COL_GAP : 0;
  const items = content.staff.length + content.vacancies.length;
  const staffFit = Math.max(1, Math.floor((room - 30 + STAFF_CARD_GAP) / (STAFF_CARD_W + STAFF_CARD_GAP)));
  const staffCols = Math.min(3, items, staffFit);
  const staffWidth = items ? staffCols * STAFF_CARD_W + (staffCols - 1) * STAFF_CARD_GAP + 30 : 0;
  const width = Math.max(CARD_W, rowWidth, staffWidth) + 2 * MARGIN;
  const cx = width / 2;

  const staffBox = (y: number): number => {
    const shown = state.staffAll ? items : Math.min(items, STAFF_CAP);
    const lines = Math.ceil(shown / staffCols);
    const h = 30 + 38 + lines * STAFF_CARD_H + (lines - 1) * STAFF_CARD_GAP + (items > STAFF_CAP ? 40 : 0);
    nodes.push({ key: "staff", role: "staff", x: cx - staffWidth / 2, y, w: staffWidth, h, cols: staffCols, shown });
    return h;
  };

  let y = column(content.focus, cx - CARD_W / 2, 0, true);
  let trunk = y;
  if (items > 0 && !content.staffAfterKids) {
    const top = y + STAFF_GAP;
    links.push({ key: "staff", d: `M${cx},${y} L${cx},${top}` });
    y = top + staffBox(top);
    trunk = y;
  }

  let rowTop = y + ROW_GAP;
  for (let r = 0; r < rows; r++) {
    const row = kids.slice(r * cols, r * cols + cols);
    const w = row.length * CARD_W + (row.length - 1) * COL_GAP;
    const x0 = cx - w / 2;
    const bus = rowTop - ROW_GAP / 2;
    let rowHeight = 0;
    row.forEach((key, i) => {
      const x = x0 + i * (CARD_W + COL_GAP);
      const first = nodes.length;
      rowHeight = Math.max(rowHeight, column(key, x, rowTop, false));
      nodes[first].dist = Math.abs(i - (row.length - 1) / 2) + r * 3;
      links.push({ key, d: elbow(cx, trunk, bus, x + CARD_W / 2, rowTop) });
    });
    rowTop += rowHeight + ROW_GAP;
  }

  let bottom = rows ? rowTop - ROW_GAP : y;
  // The rest of the top screen (people of «Правление» without blocks of their own) goes below the leaders.
  if (items > 0 && content.staffAfterKids) bottom += STAFF_GAP + staffBox(bottom + STAFF_GAP);

  return { width, height: bottom + MARGIN, nodes, links };
}
