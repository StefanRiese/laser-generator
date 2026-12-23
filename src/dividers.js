// A grid of dividers that slide into each other: slots from above in the ones
// along x ("rows"), from below in the ones along y ("columns").
import { rect, rectilinear, overlap } from "./shape.js";
import { facing } from "./common.js";

/** Sizes of the compartments: equal, or in proportion to a text like "2 1 1". */
export function shares(count, text, length, t) {
  const given = String(text ?? "").split(/[^\d.]+/).map(Number).filter((n) => n > 0);
  const r = given.length ? given.slice(0, 20) : Array(count).fill(1);
  const free = length - (r.length - 1) * t, sum = r.reduce((a, b) => a + b, 0);
  return r.map((x) => (free * x) / sum);
}
/** Where the dividers between them start. */
const starts = (cells, from, t) => cells.slice(0, -1).map(((p) => (c) => { p += c; const s = p; p += t; return s; })(from));

/**
 * Dividers in the space x0…x1, y0…y1 from z0 upwards, h high.
 *   play  shorter by this much, loose
 *   tabs  { size, keep: { front, back, left, right } }: fixed with tabs that go
 *         through floor and walls (all t thick), but not through the
 *         rectangles `keep` of a wall
 * Returns the parts and the holes for the tabs per wall, in world coordinates.
 */
export function dividers({ x0, x1, y0, y1, z0, h, t, cols, rows, play = 0, tabs }) {
  const xs = starts(cols, x0, t), ys = starts(rows, y0, t);
  const holes = { front: [], back: [], left: [], right: [], bottom: [] };
  const parts = [], mid = z0 + h / 2;

  // one divider from a to b with the crossing ones at `cross`; hole(u0, u1) → its rectangle in the floor
  const make = (a, b, cells, crossing, slotFrom, slotTo, walls, at, floorHole) => {
    const add = [rect(a + play / 2, z0, b - play / 2, z0 + h)], cut = crossing.map((c) => rect(c, slotFrom, c + t, slotTo));
    if (tabs) {
      const n = Math.max(1, Math.round(h / 45)), w = Math.min(tabs.size * 1.5, h / n / 2);
      for (const [wall, u0, u1] of [[walls[0], a - t, a], [walls[1], b, b + t]]) {
        for (let i = 0; i < n; i++) {
          const z = z0 + ((i + 0.5) * h) / n, r = rect(at, z - w / 2, at + t, z + w / 2);
          if (tabs.keep[wall].some((k) => overlap(r, k, t))) continue;
          add.push(rect(u0, r[1], u1, r[3]));
          holes[wall].push(r);
        }
      }
      let p = a;
      for (const c of cells) {
        const w2 = Math.min(tabs.size * 1.5, c / 2), m = p + c / 2;
        add.push(rect(m - w2 / 2, z0 - t, m + w2 / 2, z0));
        holes.bottom.push(floorHole(m - w2 / 2, m + w2 / 2));
        p += c + t;
      }
    }
    return rectilinear(add, cut).outlines;
  };
  ys.forEach((y, i) => parts.push({
    name: ys.length > 1 ? `Long divider ${i + 1}` : "Long divider", holes: [], place: facing.front(y, t), out: [0, 0, 0.55],
    outline: make(x0, x1, cols, xs, mid, z0 + h + 1, ["left", "right"], y, (a, b) => rect(a, y, b, y + t))[0],
  }));
  xs.forEach((x, i) => parts.push({
    name: xs.length > 1 ? `Cross divider ${i + 1}` : "Cross divider", holes: [], place: facing.right(x), out: [0, 0, 0.8],
    outline: make(y0, y1, rows, ys, z0 - 1, mid, ["front", "back"], x, (a, b) => rect(x, a, x + t, b))[0],
  }));
  return { parts, holes };
}

export const dividerParams = (main, group, cols, rows) => [
  { group, main, key: "cols", label: "Columns", value: cols, min: 1, max: 12, step: 1 },
  { group, main, key: "rows", label: "Rows", value: rows, min: 1, max: 12, step: 1 },
];
export const shareParams = [
  { group: "Unequal compartments", key: "cols_r", label: "Widths", type: "text", value: "", placeholder: "2 1 1", maxLength: 60,
    hint: "In proportion, from left to right. Replaces the number above" },
  { group: "Unequal compartments", key: "rows_r", label: "Depths", type: "text", value: "", placeholder: "1 2", maxLength: 60,
    hint: "From front to back" },
];

