// Test pieces: which cut width fits, how a corner feels, how far the hinge bends.
import { rect, rectilinear, roundedRect } from "./shape.js";
import { materialParams, sheetParams, hingeParams, hinge, bends, fingers, facing, defaultsOf } from "./common.js";
import { letters } from "./text.js";

const any = (...keys) => (P) => keys.some((k) => !!P[k]);
export const FIT_PARAMS = [
  ...materialParams(),
  { group: "Test pieces", main: true, key: "gauge", label: "Comb to find the cut width", type: "checkbox", value: 1,
    hint: "Push the tongue into the slots. The number of the one that holds it is the width of the cut" },
  { group: "Test pieces", main: true, key: "corner", label: "Corner with fingers", type: "checkbox", value: 1 },
  { group: "Test pieces", main: true, key: "strip", label: "Strip that bends", type: "checkbox", value: 1 },
  { group: "Comb", key: "g_from", label: "First value", value: 0, min: 0, max: 0.4, step: 0.01, when: any("gauge") },
  { group: "Comb", key: "g_step", label: "Step", value: 0.05, min: 0.01, max: 0.1, step: 0.01, when: any("gauge") },
  { group: "Corner", key: "finger", label: "Finger width", value: 10, min: 3, max: 50, step: 0.5, when: any("corner") },
  ...hingeParams.map((p) => ({ ...p, when: any("strip") })),
  { group: "Bendable corners", key: "r", label: "Radius", value: 24, min: 8, max: 150, step: 1, when: any("strip"), hint: "Inside" },
  { group: "Bendable corners", key: "strip_h", label: "Height of the strip", value: 60, min: 20, max: 200, step: 1, when: any("strip") },
  ...sheetParams,
];
export const FIT_DEFAULTS = defaultsOf(FIT_PARAMS);
export const SLOTS = 9;

export function fitLayout(params) {
  const P = { ...FIT_DEFAULTS, ...params }, { t } = P, parts = [], warnings = [];
  let y = 0;
  if (P.gauge) {
    // slots narrower than the material by the value below them; drawn without
    // compensation, so the one that fits names the width of the cut
    const step = Math.max(14, t + 9), L = SLOTS * step + 4, H = 32, cut = [], engrave = [];
    for (let i = 0; i < SLOTS; i++) {
      const v = P.g_from + i * P.g_step, x = 2 + (i + 0.5) * step, w = t - v;
      if (w <= 0.2) continue;
      cut.push(rect(x - w / 2, H - 14, x + w / 2, H));
      engrave.push(...letters(v.toFixed(2), 3.4, x, 10, step - 2));
    }
    parts.push({ name: "Comb", raw: true, outline: rectilinear([rect(0, 0, L, H)], cut).outlines[0], holes: [], engrave, place: { ...facing.top(0) }, out: [0, 0, 0] });
    parts.push({ name: "Tongue for the comb", raw: true, outline: roundedRect(0, 0, 40, 20, 0), holes: [], place: { o: [L + 10, 0, 0], x: [1, 0, 0], y: [0, 1, 0] }, out: [0, 0, 0] });
    y += H + 15;
  }
  if (P.corner) {
    const L = 60, H = 40, f = fingers(0, H, P.finger);
    const a = rectilinear([rect(0, 0, L, H)], f.b.map(([p, q]) => rect(0, p, t, q))).outlines[0];
    const b = rectilinear([rect(0, 0, L, H)], f.a.map(([p, q]) => rect(0, p, t, q))).outlines[0];
    parts.push({ name: "Corner, front", outline: a, holes: [], place: { o: [0, y + t, 0], x: [1, 0, 0], y: [0, 0, 1] }, out: [0, -0.4, 0] });
    // seen from inside, so that its fingers are at the front
    parts.push({ name: "Corner, side", outline: b, holes: [], place: { o: [0, y, 0], x: [0, 1, 0], y: [0, 0, 1] }, out: [-0.4, 0, 0] });
    y += L + 15;
  }
  if (P.strip) {
    const bend = (Math.PI / 2) * (P.r + t / 2), L = bend + 50, cuts = hinge(25, 25 + bend, P.strip_h, P);
    parts.push({ name: "Strip that bends", outline: roundedRect(0, 0, L, P.strip_h, 0), holes: [], lines: cuts.lines, place: { o: [0, y, 0], x: [1, 0, 0], y: [0, 1, 0] }, out: [0, 0, 0] });
    if (!bends(cuts.cols, cuts.open, P.kerf, t)) warnings.push("the strip may break: use a bigger radius, cuts closer together or thinner material");
  }
  if (!parts.length) throw new Error("choose at least one test piece");
  return { parts, warnings };
}
