// Text as outlines, for engraving. The font comes from outside: setFont(ArrayBuffer).
import * as opentype from "opentype.js";
import { bounds, move } from "./shape.js";

// a CommonJS module in Node, an ES module in the bundle
const parse = opentype.parse ?? opentype.default.parse;
let font;
export const setFont = (buffer) => { font = parse(buffer); };

/** Outlines of a text centred on (cx, cy); it shrinks to fit into maxW × maxH. Empty if nothing is left of it. */
export function letters(text, size, cx, cy, maxW, maxH = Infinity) {
  const t = String(text ?? "").trim();
  if (!t || !font) return [];
  const make = (s) => contours(font.getPath(t, 0, 0, s * 1.4)); // capitals are 0.71 of the font size high
  let loops = make(size);
  if (!loops.length) return [];
  let b = bounds(loops);
  const k = Math.min(1, maxW / (b[2] - b[0]), maxH / (b[3] - b[1]));
  if (k * size < 1.5) return [];
  if (k < 1) { loops = make(size * k); b = bounds(loops); }
  return loops.map((l) => move(l, cx - (b[0] + b[2]) / 2, cy - (b[1] + b[3]) / 2));
}

/** Outlines with straight pieces; y up. */
function contours(path) {
  const out = [];
  let p = [], x = 0, y = 0;
  const to = (nx, ny) => { x = nx; y = ny; p.push([nx, -ny]); };
  const curve = (f) => { for (let i = 1; i <= 6; i++) p.push(f(i / 6)); };
  for (const c of path.commands) {
    if (c.type === "M") { p = []; out.push(p); to(c.x, c.y); } else if (c.type === "L") to(c.x, c.y);
    else if (c.type === "Q") {
      const [a, b] = [x, y];
      curve((t) => [(1 - t) ** 2 * a + 2 * t * (1 - t) * c.x1 + t * t * c.x, -((1 - t) ** 2 * b + 2 * t * (1 - t) * c.y1 + t * t * c.y)]);
      [x, y] = [c.x, c.y];
    } else if (c.type === "C") {
      const [a, b] = [x, y], u = (t) => 1 - t;
      curve((t) => [u(t) ** 3 * a + 3 * u(t) ** 2 * t * c.x1 + 3 * u(t) * t * t * c.x2 + t ** 3 * c.x,
        -(u(t) ** 3 * b + 3 * u(t) ** 2 * t * c.y1 + 3 * u(t) * t * t * c.y2 + t ** 3 * c.y)]);
      [x, y] = [c.x, c.y];
    }
  }
  // font outlines run the other way round once y points up
  return out.filter((q) => q.length > 2).map((q) => q.reverse());
}
