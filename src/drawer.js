// Dividers for a drawer or a box you already have: only the grid, without walls.
import { materialParams, sheetParams, defaultsOf } from "./common.js";
import { dividers, dividerParams, shareParams, shares } from "./dividers.js";

export const DRAWER_PARAMS = [
  { group: "Inside of the drawer", main: true, key: "w", label: "Width", value: 300, min: 40, max: 1500, step: 1 },
  { group: "Inside of the drawer", main: true, key: "d", label: "Depth", value: 240, min: 40, max: 1500, step: 1 },
  { group: "Inside of the drawer", main: true, key: "h", label: "Height of the dividers", value: 50, min: 10, max: 300, step: 1 },
  ...dividerParams(true, "Compartments", 4, 3),
  ...materialParams(),
  ...shareParams,
  { group: "Fit", key: "play", label: "Shorter than the drawer by", value: 1, min: 0, max: 10, step: 0.1 },
  ...sheetParams,
];
export const DRAWER_DEFAULTS = defaultsOf(DRAWER_PARAMS);

export function drawerLayout(params) {
  const P = { ...DRAWER_DEFAULTS, ...params }, { t, w, d, h } = P, warnings = [];
  const cols = shares(P.cols, P.cols_r, w, t), rows = shares(P.rows, P.rows_r, d, t);
  if (cols.length === 1 && rows.length === 1) throw new Error("one compartment needs no dividers");
  if (Math.min(...cols, ...rows) < 5) throw new Error("too many compartments for this size");
  if (cols.length === 1 || rows.length === 1) warnings.push("dividers only stand up if they cross each other");
  const { parts } = dividers({ x0: 0, x1: w, y0: 0, y1: d, z0: 0, h, t, cols, rows, play: P.play });
  return { parts, warnings, outside: [w - P.play, d - P.play, h], cells: cols.length * rows.length, smallest: [Math.min(...cols), Math.min(...rows)] };
}
