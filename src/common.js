// Settings and pieces that several kinds share.
import { circle, hole, bounds, overlap, roundedRect } from "./shape.js";

export const materialParams = (thickness = 3) => [
  { group: "Material", main: true, key: "t", label: "Thickness", value: thickness, min: 1, max: 12, step: 0.1,
    hint: "Measure it: 3 mm plywood is often 2.8 or 3.2" },
  { group: "Material", main: true, key: "kerf", label: "Width of the cut", value: 0.15, min: 0, max: 0.6, step: 0.01,
    hint: "What the beam burns away. Find it with the fit test" },
];
export const sheetParams = [
  { group: "Laser bed", key: "sheet_w", label: "Width", value: 380, min: 100, max: 2000, step: 5 },
  { group: "Laser bed", key: "sheet_h", label: "Depth", value: 290, min: 100, max: 2000, step: 5,
    hint: "Size of the sheets, or of what your laser can reach" },
  { group: "Laser bed", key: "gap", label: "Between parts, and to the edge", value: 3, min: 0, max: 20, step: 0.5 },
];
/** Settings that go along when another kind or a sample is chosen. */
export const MATERIAL_KEYS = ["t", "kerf", "sheet_w", "sheet_h", "gap"];

export const hingeParams = [
  { group: "Bendable corners", key: "pitch", label: "Between the cuts", value: 1.6, min: 0.8, max: 5, step: 0.1,
    hint: "Closer cuts bend more easily, but break sooner" },
  { group: "Bendable corners", key: "cut_l", label: "Length of a cut", value: 30, min: 8, max: 80, step: 1 },
  { group: "Bendable corners", key: "bridge", label: "Between two cuts in a row", value: 4, min: 1.5, max: 12, step: 0.5 },
];

export const defaultsOf = (params) => Object.fromEntries(params.map((p) => [p.key, p.value]));

/**
 * Splits a…b into an odd number of fingers. The first and the last one belong
 * to side A: { a: [[from, to], …], b: […] }.
 */
export function fingers(a, b, size) {
  const L = b - a;
  let n = Math.floor(L / size);
  if (n % 2 === 0) n--;
  if (n < 3) n = L >= 6 ? 3 : 1; // a plain butt joint if there is no room
  const at = (i) => a + (L * i) / n;
  const out = { a: [], b: [] };
  for (let i = 0; i < n; i++) (i % 2 ? out.b : out.a).push([at(i), at(i + 1)]);
  return out;
}

// where a part is: `o` + x·`x` + y·`y`, its thickness along x × y (its face, which is engraved)
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NX = [-1, 0, 0], NY = [0, -1, 0];
export const facing = {
  front: (y, t) => ({ o: [0, y + t, 0], x: X, y: Z }), // material from y to y + t
  back: (W, y) => ({ o: [W, y, 0], x: NX, y: Z }),
  left: (D, x, t) => ({ o: [x + t, D, 0], x: NY, y: Z }),
  right: (x) => ({ o: [x, 0, 0], x: Y, y: Z }),
  top: (z) => ({ o: [0, 0, z], x: X, y: Y }),
  bottom: (D, z, t) => ({ o: [0, D, z + t], x: X, y: NY }),
};

/** Flat hinge between s0 and s1 on a strip of height H: straight cuts in turns, as pairs of points. */
export function hinge(s0, s1, H, { pitch, cut_l, bridge }) {
  const cols = Math.max(2, Math.floor((s1 - s0) / pitch));
  const m = Math.max(2, Math.round(H / (cut_l + bridge))), P = H / m, g = Math.min(bridge, P / 2) / 2;
  const lines = [];
  for (let c = 0; c < cols; c++) {
    const x = s0 + ((c + 0.5) * (s1 - s0)) / cols;
    // bridges at the multiples of P, or half way between them
    const mids = c % 2 ? Array.from({ length: m }, (_, k) => (k + 0.5) * P) : Array.from({ length: m - 1 }, (_, k) => (k + 1) * P);
    let z = 0;
    for (const b of [...mids, null]) {
      const end = b === null ? H : b - g;
      lines.push([[x, z], [x, end]]);
      z = b + g;
    }
  }
  return { lines, cols, open: 1 - (2 * g) / P };
}

/** Is the hinge loose enough for a corner of 90°? The cuts have to take up what the inner side is shorter. */
export const bends = (cols, open, kerf, t) => cols * open * kerf >= (Math.PI / 4) * t;

const HOLES = {
  1: (x, y, s) => Array.from({ length: 6 }, (_, i) => [x + (s / 2) * Math.cos((i + 0.5) * Math.PI / 3), y + (s / 2) * Math.sin((i + 0.5) * Math.PI / 3)]),
  2: (x, y, s) => circle(x, y, s / 2),
};
/** Holes that fill the area [x0, y0, x1, y1] evenly but stay clear of the rectangles `keep`. kind: 1 hexagons, 2 circles, 3 slots. */
export function pattern(kind, [x0, y0, x1, y1], size, bar, keep) {
  const out = [], w = x1 - x0, h = y1 - y0;
  if (!kind || w < size || h < size) return out;
  const free = (l) => { const b = bounds([l]); return !keep.some((k) => overlap(b, k, bar)); };
  if (kind === 3) {
    const n = Math.floor((w + bar) / (size + bar)), xa = x0 + (w - n * (size + bar) + bar) / 2;
    const rows = Math.max(1, Math.round(h / 60)), rh = (h + bar) / rows - bar;
    if (rh < size) return out;
    for (let i = 0; i < n; i++) {
      for (let r = 0; r < rows; r++) {
        const x = xa + i * (size + bar), y = y0 + r * (rh + bar), l = roundedRect(x, y, x + size, y + rh, size / 2);
        if (free(l)) out.push(hole(l));
      }
    }
    return out;
  }
  // rows shifted by half a step
  const across = kind === 1 ? (size * Math.sqrt(3)) / 2 : size;
  const dx = across + bar, dy = (dx * Math.sqrt(3)) / 2;
  const n = Math.floor((w - across) / dx) + 1, rows = Math.floor((h - size) / dy) + 1;
  const xa = (x0 + x1 - (n - 1) * dx) / 2, ya = (y0 + y1 - (rows - 1) * dy) / 2;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n - (r % 2); i++) {
      const l = HOLES[kind](xa + (i + (r % 2) / 2) * dx, ya + r * dy, size);
      if (free(l)) out.push(hole(l));
    }
  }
  return out;
}
export const patternParams = [
  { group: "Holes in the walls", key: "pattern", label: "Pattern", type: "select", value: 0,
    options: [{ v: 0, label: "None" }, { v: 1, label: "Honeycomb" }, { v: 2, label: "Round holes" }, { v: 3, label: "Slots" }] },
  { group: "Holes in the walls", key: "pat_size", label: "Size", value: 10, min: 3, max: 40, step: 0.5, when: (P) => P.pattern > 0 },
  { group: "Holes in the walls", key: "pat_bar", label: "Between them", value: 4, min: 2, max: 15, step: 0.5, when: (P) => P.pattern > 0 },
];

export const GRIP = { key: "grip", label: "To lift it", type: "choice", value: 1,
  options: [{ v: 0, label: "Nothing" }, { v: 1, label: "Hole" }, { v: 2, label: "Knob" }] };

/** A lid that lies on top: a cover and a smaller plate glued below it that keeps it in place. */
export function liftLid({ W, D, H, t, cover, plate, grip, engrave }) {
  const c = [W / 2, D / 2], R = Math.min(10, W / 6, D / 6);
  const holes = grip === 1 ? [hole(circle(...c, R))] : [];
  const parts = [
    { name: "Lid", outline: cover, holes, engrave: engrave ?? [], place: facing.top(H), out: [0, 0, 1] },
    { name: "Lid, lower plate", outline: plate, holes: holes.map((h) => [...h]), place: facing.top(H - t), out: [0, 0, 0.7] },
  ];
  if (grip === 2) {
    parts.push({ name: "Knob, small disc", outline: circle(...c, R * 0.7), holes: [], place: facing.top(H + t), out: [0, 0, 1.2] },
      { name: "Knob, big disc", outline: circle(...c, R * 1.3), holes: [], place: facing.top(H + 2 * t), out: [0, 0, 1.4] });
  }
  return parts;
}

