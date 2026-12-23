// Stands: two side plates, joined by panels whose tabs go through them.
// World: x = across, y = to the back, z = up. The side plates are drawn in y, z.
import { rect, rectilinear, roundedRect, fillet, offset, hole, bounds, area } from "./shape.js";
import { materialParams, sheetParams, facing, defaultsOf } from "./common.js";

const DEVICE = 0, LAPTOP = 1, HEADPHONES = 2;
const is = (type, more) => (P) => P.type === type && (!more || more(P));

export const STAND_PARAMS = [
  { group: "Stand", main: true, key: "type", label: "For", type: "select", value: DEVICE,
    options: [{ v: DEVICE, label: "Phone, tablet, book" }, { v: LAPTOP, label: "Laptop" }, { v: HEADPHONES, label: "Headphones" }] },
  { group: "Size of the device", main: true, key: "w", label: "Width", value: 75, min: 40, max: 500, step: 1, when: is(DEVICE), hint: "The way it stands, with its case" },
  { group: "Size of the device", main: true, key: "h", label: "Height", value: 155, min: 50, max: 500, step: 1, when: is(DEVICE) },
  { group: "Size of the device", main: true, key: "th", label: "Thickness", value: 12, min: 5, max: 60, step: 0.5, when: is(DEVICE) },
  { group: "Size of the device", main: true, key: "tilt", label: "Angle", value: 65, min: 25, max: 80, step: 1, when: is(DEVICE), hint: "90° would be upright" },
  { group: "Size of the laptop", main: true, key: "lw", label: "Width", value: 320, min: 180, max: 500, step: 1, when: is(LAPTOP) },
  { group: "Size of the laptop", main: true, key: "ld", label: "Depth", value: 225, min: 130, max: 400, step: 1, when: is(LAPTOP) },
  { group: "Size of the laptop", main: true, key: "lh", label: "Raise the front by", value: 70, min: 35, max: 250, step: 1, when: is(LAPTOP) },
  { group: "Size of the laptop", main: true, key: "la", label: "Angle", value: 12, min: 0, max: 35, step: 1, when: is(LAPTOP) },
  { group: "Size", main: true, key: "hh", label: "Height", value: 260, min: 150, max: 400, step: 1, when: is(HEADPHONES), hint: "The ear cups have to hang free" },
  { group: "Size", main: true, key: "hw", label: "Width of the top", value: 110, min: 70, max: 180, step: 1, when: is(HEADPHONES) },
  { group: "Size", main: true, key: "hx", label: "Width of the headband", value: 40, min: 25, max: 80, step: 1, when: is(HEADPHONES) },
  ...materialParams(),
  { group: "Details", key: "cable", label: "Opening for the charging cable", type: "checkbox", value: 1, when: is(DEVICE) },
  { group: "Details", key: "lift", label: "Room below the device", value: 20, min: 0, max: 100, step: 1, when: is(DEVICE), hint: "For the plug" },
  { group: "Details", key: "lip", label: "Edge in front", value: 10, min: 4, max: 40, step: 1, when: (P) => P.type !== HEADPHONES, hint: "Keeps the device from sliding off" },
  { group: "Details", key: "share", label: "Width of the stand in %", value: 70, min: 40, max: 95, step: 1, when: (P) => P.type !== HEADPHONES, hint: "Of the device, which lies on both side plates" },
  { group: "Details", key: "base", label: "Depth of the foot", value: 130, min: 90, max: 250, step: 1, when: is(HEADPHONES) },
  { group: "Details", key: "round", label: "Rounded corners", value: 5, min: 0, max: 20, step: 0.5 },
  ...sheetParams,
];
export const STAND_DEFAULTS = defaultsOf(STAND_PARAMS);

const tooSmall = () => { throw new Error("the stand is too small for this material"); };

/**
 * A panel between the side plates, `inner` wide. In y, z it starts at p and
 * goes `length` in the direction d; its thickness is to the left of d.
 * Returns the part and the holes for its tabs in the side plates.
 */
function between(name, { inner, x, t, p, d, length, cut = [], out }) {
  if (length < Math.max(10, 2 * t)) tooSmall();
  const n = length > 90 ? 2 : 1, w = Math.min(25, length / n / 2), tabs = [];
  for (let i = 0; i < n; i++) { const m = ((i + 0.5) * length) / n; tabs.push([m - w / 2, m + w / 2]); }
  const { outlines, holes } = rectilinear([rect(0, 0, inner, length), ...tabs.flatMap(([a, b]) => [rect(-t, a, 0, b), rect(inner, a, inner + t, b)])], cut);
  const at = (s, k) => [p[0] + d[0] * s - d[1] * k, p[1] + d[1] * s + d[0] * k];
  return {
    part: { name, outline: outlines[0], pieces: outlines.length, holes, place: { o: [x, ...p], x: [1, 0, 0], y: [0, ...d] }, out },
    holes: tabs.map(([a, b]) => hole([at(a, 0), at(b, 0), at(b, t), at(a, t)])),
  };
}

function sides(outline, holes, W, t) {
  return [["Left side", 0, -0.6], ["Right side", W - t, 0.6]].map(([name, x, o]) =>
    ({ name, outline, holes, place: facing.right(x), out: [o, 0, 0] }));
}

/** Leaning device. f = out of the backrest towards the front, e = up along it; the device's lower back edge is at 0, 0. */
function device(P) {
  const { t, th } = P, a = (P.tilt * Math.PI) / 180, m = Math.max(6, 1.5 * t), band = 2 * m + t, rim = Math.max(8, 2 * t);
  const F = [-Math.sin(a), Math.cos(a)], E = [Math.cos(a), Math.sin(a)];
  const W = (P.w * P.share) / 100, inner = W - 2 * t, L = Math.max(P.h * 0.6, 45);
  if (inner < 15) tooSmall();
  // from the front corner of the edge to the back of the seat nothing may be below the floor
  const q = [0, P.lift + band * (E[1] + Math.max(0, F[1]))];
  const raw = (f, e) => [q[0] + F[0] * f + E[0] * e, q[1] + F[1] * f + E[1] * e];
  const front = Math.min(raw(th + rim, -band)[0], raw(th + rim, P.lip)[0]);
  const at = (f, e) => { const [y, z] = raw(f, e); return [y - front, z]; };
  // the feet reach a bit further back than the middle of the device
  const centre = at(th / 2, P.h / 2)[0], top = at(-band, L), D = Math.max(top[0], centre + 20 + 0.1 * P.h);
  const loop = [[0, 0], [D, 0], top, at(0, L), at(0, 0), at(th, 0), at(th, P.lip), at(th + rim, P.lip), at(th + rim, -band)];

  const middle = inner / 2, plug = Math.min(16, inner / 2), cuts = (r) => (P.cable ? [r] : []);
  const opt = { inner, x: t, t };
  const rest = between("Backrest", { ...opt, p: at(-m, 0), d: E, length: L - m, out: [0, 0.3, 0.5],
    cut: cuts(rect(middle - plug / 2, -1, middle + plug / 2, 14)) });
  const seat = between("Seat", { ...opt, p: at(-m - t, -m), d: F, length: th + m + t, out: [0, -0.7, 0],
    cut: cuts(rect(middle - plug / 2, m + t, middle + plug / 2, th + m + t + 1)) });
  // a bar that keeps the feet apart, lying near the floor; the back edge leans in a little
  const lean = (D - top[0]) / top[1], len = Math.min(40, D * 0.4);
  const bar = between("Bar", { ...opt, p: [D - m - lean * (2 * m + t + 3) - len, m + 3], d: [1, 0], length: len, out: [0, 0.6, 0] });
  const foot = Math.min(15, D / 4); // stands on two feet
  loop.splice(1, 0, [foot, 0], [foot + 3, 3], [D - foot - 3, 3], [D - foot, 0]);
  return { loop, list: [rest, seat, bar], W, D, device: { at, th, h: P.h, w: P.w, centre } };
}

function laptop(P) {
  const { t } = P, a = (P.la * Math.PI) / 180, m = Math.max(6, 1.5 * t), band = Math.max(22, 2 * m + t), rim = Math.max(8, 2 * t);
  const E = [Math.cos(a), Math.sin(a)], F = [-Math.sin(a), Math.cos(a)], L = P.ld * 0.8, W = (P.lw * P.share) / 100, inner = W - 2 * t;
  const q = [P.lip * E[1] + rim * E[0], P.lh];
  const at = (e, f) => [q[0] + E[0] * e + F[0] * f, q[1] + E[1] * e + F[1] * f];
  const back = at(L, 0), D = back[0];
  const loop = [[0, 0], [D, 0], back, q, at(0, P.lip), at(-rim, P.lip)];
  const up = [0, 1], opt = { inner, x: t, t };
  const frontBar = between("Front bar", { ...opt, p: [m + t, m], d: up, length: Math.min(60, P.lh - rim * E[1] - 2 * m), out: [0, -0.5, 0] });
  const backBar = between("Back bar", { ...opt, p: [D - m, m], d: up, length: Math.min(60, back[1] - band - 2 * m), out: [0, 0.5, 0] });
  const len = Math.min(50, L - 3 * band);
  const topBar = between("Top bar", { ...opt, p: at(L - band - m - len, -m - t), d: E, length: len, out: [0, 0, 0.5] });
  // the middle of the side plates is open
  const line = (y) => q[1] + ((y - q[0]) * E[1]) / E[0];
  const frame = [[0, 0], [D, 0], [D, line(D)], [0, line(0)]], open = [];
  if (line(0) > 2 * band + 15 && D > 2 * band + 15) open.push(hole(fillet(offset(frame, -band), 8)));
  return { loop, list: [frontBar, backBar, topBar], W, D, open, device: { at: (f, e) => at(e, f), th: 18, h: P.ld, w: P.lw, centre: at(P.ld / 2, 0)[0] } };
}

function headphones(P) {
  const { t, hw } = P, D = P.hw + 50, c = D / 2, col = Math.max(24, 2 * t + 14), end = 14;
  const X = P.base, W = P.hx, inner = W - 2 * t, x0 = (X - W) / 2;
  if (inner < 12) tooSmall();
  const R = hw * 0.6, sag = R - Math.sqrt(R * R - (hw * hw) / 4), ze = P.hh - sag, zn = ze - end - 30;
  const n = 32, a1 = Math.asin(hw / 2 / R);
  const top = Array.from({ length: n + 1 }, (_, i) => { const a = a1 - (2 * a1 * i) / n; return [c + R * Math.sin(a), P.hh - R + R * Math.cos(a)]; });
  const tab = 14, tabs = [c - col + 6, c + col - 6 - tab];
  const loop = [
    ...tabs.flatMap((y) => [[y, t], [y, 0], [y + tab, 0], [y + tab, t]]),
    [c + col, t], [c + col, zn], [c + hw / 2, ze - end], ...top, [c - hw / 2, ze - end], [c - col, zn], [c - col, t]];
  // the base has its corners at y = 0…D, the column stands in its middle
  const opt = { inner, x: x0 + t, t, d: [0, 1] };
  const low = between("Lower web", { ...opt, p: [c + t / 2, t + 12], length: Math.min(80, (zn - t) * 0.45), out: [0, 0.8, 0] });
  const high = between("Upper web", { ...opt, p: [c + t / 2, zn - 20], length: ze - zn + 10, out: [0, 0.8, 0] });
  const slots = [x0, x0 + W - t].flatMap((x) => tabs.map((y) => hole(roundedRect(x, y, x + t, y + tab, 0))));
  const base = { name: "Foot", outline: roundedRect(0, 0, X, D, Math.max(P.round, 1) * 2), holes: slots, place: facing.top(0), out: [0, 0, -0.4] };
  return { loop, list: [low, high], W, D, X, x0, base, keep: ([, z]) => z <= t + 1e-6 };
}

export function standLayout(params) {
  const P = { ...STAND_DEFAULTS, ...params }, { t } = P;
  const S = [device, laptop, headphones][P.type](P);
  if (S.loop.some(([, z]) => z < -1e-6) || area(S.loop) <= 0) tooSmall();
  const outline = fillet(S.loop, P.round, S.keep), x0 = S.x0 ?? 0;
  const holes = [...(S.open ?? []), ...S.list.flatMap((l) => l.holes)];
  const parts = [...sides(outline, holes, S.W, t).map((p) => (x0 ? { ...p, place: { ...p.place, o: [p.place.o[0] + x0, 0, 0] } } : p)),
    ...S.list.map((l) => l.part), ...(S.base ? [S.base] : [])];
  const [, , y1, z1] = bounds([outline]);
  const outside = [S.X ?? S.W, S.base ? S.D : y1, z1], mm = (v) => Math.round(v * 10) / 10;
  return { parts, warnings: [], outside, device: S.device, note: `Stand <strong>${outside.map(mm).join(" × ")} mm</strong>` };
}
