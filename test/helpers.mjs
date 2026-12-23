import { readFileSync } from "node:fs";
import { setFont } from "../src/text.js";
import { inside } from "../src/shape.js";
import { cross } from "../src/common.js";

const f = readFileSync(new URL("../node_modules/@fontsource/roboto/files/roboto-latin-700-normal.woff", import.meta.url));
setFont(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function inFlat(s, t, p) {
  const { o, x, y } = s.place, v = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], z = dot(v, cross(x, y));
  if (z <= 0 || z >= t) return false;
  const a = dot(v, x), b = dot(v, y);
  return inside(s.outline, a, b) && !s.holes.some((h) => inside(h, a, b));
}
function inBend(b, p) {
  const dx = p[0] - b.cx, dy = p[1] - b.cy, r = Math.hypot(dx, dy);
  const a = (Math.atan2(dy, dx) - b.a0 + 8 * Math.PI) % (2 * Math.PI);
  return r < b.R && r > b.R - b.t && a < Math.PI / 2 && p[2] > b.z0 && p[2] < b.z1;
}
/** Names of the parts that have material at the point p. */
export const at = (parts, t, p) => parts.filter((q) =>
  q.view ? q.view.flats.some((s) => inFlat(s, t, p)) || q.view.bends.some((b) => inBend(b, p)) : inFlat(q, t, p)).map((q) => q.name);

/** The same "random" numbers in every run. */
export function random(seed = 1) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}
