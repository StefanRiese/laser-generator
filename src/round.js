// Box with rounded corners: a long wall that bends round the floor, closed by
// a dovetail seam in the middle of the back. If it is longer than the laser
// bed it becomes a front and a back half, with the seams left and right.
import { arc, roundedRect, tidy, hole, bounds } from "./shape.js";
import { materialParams, sheetParams, hingeParams, patternParams, pattern, hinge, bends, facing, liftLid, GRIP, defaultsOf } from "./common.js";
import { letters } from "./text.js";

const SEAM = 4; // depth of the dovetails

export const ROUND_PARAMS = [
  { group: "Size", main: true, key: "w", label: "Width", value: 100, min: 50, max: 400, step: 1 },
  { group: "Size", main: true, key: "d", label: "Depth", value: 80, min: 30, max: 400, step: 1 },
  { group: "Size", main: true, key: "h", label: "Height", value: 60, min: 20, max: 300, step: 1 },
  { group: "Size", main: true, key: "r", label: "Corner radius", value: 24, min: 8, max: 150, step: 1 },
  ...materialParams(),
  { group: "Lid", main: true, key: "lid", label: "Lift-off lid", type: "checkbox", value: 1 },
  { group: "Lid details", ...GRIP, when: (P) => !!P.lid },
  { group: "Lid details", key: "play", label: "Play", value: 0.6, min: 0, max: 3, step: 0.1, when: (P) => !!P.lid },
  { group: "Lid details", key: "lid_text", label: "Text on the lid", type: "text", value: "", maxLength: 40, when: (P) => !!P.lid },
  { group: "Lid details", key: "lid_size", label: "Letter height", value: 10, min: 3, max: 80, step: 1, when: (P) => !!P.lid && !!P.lid_text },
  { group: "Text on the front", key: "text", label: "Text", type: "text", value: "", maxLength: 40 },
  { group: "Text on the front", key: "text_size", label: "Letter height", value: 10, min: 3, max: 80, step: 1, when: (P) => !!P.text },
  ...patternParams,
  ...hingeParams,
  { group: "Size of what", key: "outer", label: "The size is", type: "choice", value: 0,
    options: [{ v: 0, label: "Inside" }, { v: 1, label: "Outside" }] },
  ...sheetParams,
];
export const ROUND_DEFAULTS = defaultsOf(ROUND_PARAMS);

export function roundLayout(params) {
  const P = { ...ROUND_DEFAULTS, ...params }, { t } = P, warnings = [];
  const foot = t, above = P.lid ? t : 0;
  const W = P.outer ? P.w : P.w + 2 * t, D = P.outer ? P.d : P.d + 2 * t, H = P.outer ? P.h : P.h + foot + t + above;
  const inner = [W - 2 * t, D - 2 * t, H - foot - t - above];
  if (inner[2] < 5) throw new Error("the box is too low for this material");
  // straight pieces are needed for the seams and for the tabs of the floor
  const around = (r) => 2 * (W + D - 4 * r) + 2 * Math.PI * (r - t / 2); // measured in the middle of the material
  const bed = Math.max(P.sheet_w, P.sheet_h) - 2 * P.gap - 1, wanted = P.outer ? P.r : P.r + t;
  const limit = (halves) => Math.min((W - (halves ? 15 : 40)) / 2, (D - (halves ? 40 : 15)) / 2);
  const halves = around(Math.min(wanted, limit(false))) > bed && limit(true) >= t + 2;
  const most = limit(halves);
  if (most < t + 2) throw new Error("the box is too small for rounded corners");
  let R = wanted;
  if (R > most) { R = most; warnings.push(`corner radius limited to ${Math.floor(P.outer ? R : R - t)} mm, the walls need a straight piece`); }
  R = Math.max(R, t + 1);

  const fx = W - 2 * R, fy = D - 2 * R, bend = (Math.PI / 2) * (R - t / 2);
  const z0 = foot, z1 = foot + t;

  // ---- the four sides from corner to corner, seen from outside, with the tabs of the floor: [centre, width]
  const two = (f) => { const w = Math.min(15, f / 2 - 2 * SEAM - 6); return [[f / 4, w], [(3 * f) / 4, w]]; };
  const one = (f) => [[f / 2, Math.min(15, f / 2)]];
  const tabsX = halves && fx < 40 ? one(fx) : two(fx), tabsY = halves ? two(fy) : one(fy);
  const q = Math.PI / 2;
  const SIDES = { // at: where the point u of the side is; corner: the bend that follows
    back: { w: fx, tabs: tabsX, at: (u) => ({ o: [W - R - u, D - t, 0], x: [-1, 0, 0], y: [0, 0, 1] }), corner: [R, D - R, q] },
    left: { w: fy, tabs: tabsY, at: (u) => ({ o: [t, D - R - u, 0], x: [0, -1, 0], y: [0, 0, 1] }), corner: [R, R, 2 * q] },
    front: { w: fx, tabs: tabsX, at: (u) => ({ o: [R + u, t, 0], x: [1, 0, 0], y: [0, 0, 1] }), corner: [W - R, R, 3 * q] },
    right: { w: fy, tabs: tabsY, at: (u) => ({ o: [W - t, R + u, 0], x: [0, 1, 0], y: [0, 0, 1] }), corner: [W - R, D - R, 4 * q] },
  };

  // ---- the wall: straight pieces with bends between them
  const slot = ([c, w], u) => [c - w / 2 - u, z0, c + w / 2 - u, z1];
  const seam = (() => { // the dovetails, from the bottom up
    const n = Math.max(1, Math.round(H / 30)), p = H / n, out = [];
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * p;
      out.push([0, c - p * 0.17], [-SEAM, c - p * 0.25], [-SEAM, c + p * 0.25], [0, c + p * 0.17]);
    }
    return out;
  })();
  const margin = Math.max(4, P.pat_bar);
  let cols = 0, open = 1;

  /** One piece of wall; list = sides it runs along, the first and the last one from and to their middle. */
  const wall = (name, list, out) => {
    const part = { name, holes: [], engrave: [], lines: [], out, view: { flats: [], bends: [] } };
    let s = 0;
    list.forEach((side, i) => {
      const S = SIDES[side], first = i === 0, last = i === list.length - 1;
      const u0 = first ? S.w / 2 : 0, w = (last ? S.w / 2 : S.w) - u0;
      const slots = S.tabs.filter(([c]) => c > u0 && c < u0 + w).map((x) => slot(x, u0));
      const f = { holes: slots.map((r) => hole(roundedRect(...r, 0))), engrave: [], place: S.at(u0), outline: tidy([
        [0, 0], [w, 0], ...(last ? seam.map(([x, z]) => [w + x, z]) : []), [w, H], [0, H], ...(first ? [...seam].reverse() : [])]) };
      const keep = [...slots];
      if (side === "front" && P.text.trim()) {
        f.engrave = letters(P.text, P.text_size, w / 2, (H - above + z1) / 2, w - 4, H - above - z1 - 6);
        if (f.engrave.length) keep.push(bounds(f.engrave));
        else warnings.push("no room for the text on the front");
      }
      const m = SEAM + margin;
      f.holes.push(...pattern(P.pattern, [first ? m : 2, z1 + margin, w - (last ? m : 2), H - above - margin], P.pat_size, P.pat_bar, keep));
      const go = (l) => l.map(([x, y]) => [x + s, y]);
      part.holes.push(...f.holes.map(go));
      part.engrave.push(...f.engrave.map(go));
      part.view.flats.push(f);
      s += w;
      if (last) return;
      const cuts = hinge(s, s + bend, H, P), [cx, cy, a0] = S.corner;
      ({ cols, open } = cuts);
      part.lines.push(...cuts.lines);
      part.view.bends.push({ cx, cy, a0, R, t, z0: 0, z1: H, lines: cuts.lines.map((l) => l.map(([x, z]) => [(x - s) / bend, z])) });
      s += bend;
    });
    part.outline = tidy([[0, 0], [s, 0], ...seam.map(([x, z]) => [s + x, z]), [s, H], [0, H], ...[...seam].reverse()]);
    return part;
  };
  const walls = halves
    ? [wall("Wall, front half", ["left", "front", "right"], [0, -0.7, 0]), wall("Wall, back half", ["right", "back", "left"], [0, 0.7, 0])]
    : [wall("Wall", ["back", "left", "front", "right", "back"], [0, 0, 0])];
  if (!bends(cols, open, P.kerf, t)) warnings.push("the corners may break: use a bigger radius, cuts closer together or thinner material");

  // ---- floor with its tabs, seen from above
  const floor = () => {
    const r = R - t, a = t, b = W - t, c = t, d = D - t, out = [];
    const tab = (o, u, n, list) => list.forEach(([m, w]) => {
      const p = (k, h) => [o[0] + u[0] * k + n[0] * h, o[1] + u[1] * k + n[1] * h];
      out.push(p(m - w / 2, 0), p(m - w / 2, t), p(m + w / 2, t), p(m + w / 2, 0));
    });
    tab([R, c], [1, 0], [0, -1], tabsX);
    out.push(...arc(b - r, c + r, r, -q, 0));
    tab([b, R], [0, 1], [1, 0], tabsY);
    out.push(...arc(b - r, d - r, r, 0, q));
    tab([W - R, d], [-1, 0], [0, 1], tabsX);
    out.push(...arc(a + r, d - r, r, q, 2 * q));
    tab([a, D - R], [0, -1], [-1, 0], tabsY);
    out.push(...arc(a + r, c + r, r, 2 * q, 3 * q));
    return tidy(out);
  };
  const parts = [...walls, { name: "Floor", outline: floor(), holes: [], place: facing.top(z0), out: [0, 0, -1] }];
  if (P.lid) {
    const p = t + P.play / 2, r = P.grip ? Math.min(10, W / 6, D / 6) * (P.grip === 2 ? 1.3 : 1) : 0, room = D / 2 - r;
    const text = P.grip ? letters(P.lid_text, P.lid_size, W / 2, room / 2 + 1, W - R, room - 8) : letters(P.lid_text, P.lid_size, W / 2, D / 2, W - R, D - 10);
    if (P.lid_text.trim() && !text.length) warnings.push("no room for the text on the lid");
    parts.push(...liftLid({ W, D, H, t, grip: P.grip, engrave: text,
      cover: roundedRect(0, 0, W, D, R), plate: roundedRect(p, p, W - p, D - p, R - p) }));
  }
  return { parts, warnings, outside: [W, D, H + (P.lid ? t : 0)], inside: inner };
}
