// Compensates the width of the cut and lays the parts on sheets.
import { offset, bounds, move } from "./shape.js";

/** What the laser has to follow: outlines grow and holes shrink by half the width of the cut. */
export function cutShape(part, kerf) {
  const d = part.raw ? 0 : kerf / 2;
  return { name: part.name, outline: offset(part.outline, d), holes: part.holes.map((h) => offset(h, d)),
    lines: part.lines ?? [], engrave: part.engrave ?? [] };
}

const turned = (l) => l.map(([x, y]) => [-y, x]);
const all = (s, f) => ({ ...s, outline: f(s.outline), holes: s.holes.map(f), lines: s.lines.map(f), engrave: s.engrave.map(f) });

/** Free rectangles left after putting r into them, without those inside another one. */
function occupy(free, r) {
  const out = [];
  for (const f of free) {
    if (r.x >= f.x + f.w || r.x + r.w <= f.x || r.y >= f.y + f.h || r.y + r.h <= f.y) { out.push(f); continue; }
    if (r.x > f.x) out.push({ ...f, w: r.x - f.x });
    if (r.x + r.w < f.x + f.w) out.push({ ...f, x: r.x + r.w, w: f.x + f.w - r.x - r.w });
    if (r.y > f.y) out.push({ ...f, h: r.y - f.y });
    if (r.y + r.h < f.y + f.h) out.push({ ...f, y: r.y + r.h, h: f.y + f.h - r.y - r.h });
  }
  const within = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  return out.filter((a, i) => !out.some((b, j) => i !== j && within(a, b) && (!within(b, a) || j < i)));
}

function pack(items, W, H, gap) {
  const sheets = [], tooBig = [];
  for (const it of items) {
    let best = null;
    const fits = (sheet, i) => {
      for (const f of sheet.free) {
        for (const [w, h, turn] of [[it.w, it.h, false], [it.h, it.w, true]]) {
          if (w > f.w + 1e-6 || h > f.h + 1e-6) continue;
          const score = i * 1e9 + (f.y + h) * 1e4 + f.x; // first sheet, as low as possible, then left
          if (!best || score < best.score) best = { score, i, x: f.x, y: f.y, w, h, turn };
        }
      }
    };
    sheets.forEach(fits);
    if (!best) {
      const fresh = { free: [{ x: gap, y: gap, w: W - gap, h: H - gap }], items: [] };
      fits(fresh, sheets.length);
      if (!best) { tooBig.push(it); continue; }
      sheets.push(fresh);
    }
    const s = sheets[best.i];
    s.items.push({ it, ...best });
    s.free = occupy(s.free, best);
  }
  const last = sheets.at(-1);
  return { sheets, tooBig, score: sheets.length * 1e6 + (last ? Math.max(...last.items.map((p) => p.y + p.h)) : 0) };
}

/**
 * Sheets of { w, h, parts, tooBig? } with the shapes in place, lower left corner at 0,
 * with `gap` between the parts and to the edges.
 * A part that fits on no sheet gets one of its own size.
 */
export function sheets(parts, { kerf, sheet_w: W, sheet_h: H, gap }) {
  const items = parts.map((p, index) => {
    const shape = cutShape(p, kerf), [x0, y0, x1, y1] = bounds([shape.outline]);
    return { shape, index, x0, y0, w: x1 - x0 + gap, h: y1 - y0 + gap };
  });
  const orders = [(a) => Math.max(a.w, a.h), (a) => a.w * a.h, (a) => Math.min(a.w, a.h), (a) => a.w + a.h];
  const best = orders.map((o) => pack([...items].sort((a, b) => o(b) - o(a)), W, H, gap)).reduce((a, b) => (b.score < a.score ? b : a));
  const put = (it, x, y, turn) => {
    const s = turn ? all(it.shape, turned) : it.shape, [x0, y0] = bounds([s.outline]);
    return { index: it.index, turn, dx: x - x0, dy: y - y0, shape: all(s, (l) => move(l, x - x0, y - y0)) };
  };
  return [
    ...best.sheets.map((s) => ({ w: W, h: H, parts: s.items.map((p) => put(p.it, p.x, p.y, p.turn)) })),
    ...best.tooBig.map((it) => ({ w: it.w + gap, h: it.h + gap, tooBig: true, parts: [put(it, gap, gap, false)] })),
  ];
}

/** Length of all cuts in mm. */
export function cutLength(list) {
  const len = (l, closed) => l.reduce((s, p, i) => {
    const n = l[i + 1] ?? (closed ? l[0] : p);
    return s + Math.hypot(n[0] - p[0], n[1] - p[1]);
  }, 0);
  return list.flatMap((s) => s.parts).reduce((sum, { shape: s }) =>
    sum + len(s.outline, true) + s.holes.reduce((a, h) => a + len(h, true), 0) + s.lines.reduce((a, h) => a + len(h, false), 0), 0);
}
