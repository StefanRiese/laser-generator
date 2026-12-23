// Box with finger joints. World: x = width, y = depth (front at 0), z = up.
// Front and back have the first and last finger of all their edges and the
// corners; left and right those of the edges to floor and top.
import { rect, rectilinear, mirror, roundedRect, roundCorners, bounds, circle, hole } from "./shape.js";
import { materialParams, sheetParams, patternParams, pattern, fingers, facing, liftLid, GRIP, defaultsOf } from "./common.js";
import { dividers, dividerParams, shareParams, shares } from "./dividers.js";
import { letters } from "./text.js";

const OPEN = 0, LIFT = 1, SLIDE = 2, CLOSED = 3;

export const BOX_PARAMS = [
  { group: "Size", main: true, key: "w", label: "Width", value: 150, min: 20, max: 600, step: 1 },
  { group: "Size", main: true, key: "d", label: "Depth", value: 100, min: 20, max: 600, step: 1 },
  { group: "Size", main: true, key: "h", label: "Height", value: 60, min: 10, max: 500, step: 1 },
  ...materialParams(),
  { group: "Lid", main: true, key: "lid", label: "Lid", type: "select", value: LIFT,
    options: [{ v: OPEN, label: "None" }, { v: LIFT, label: "Lift-off" }, { v: SLIDE, label: "Sliding" }, { v: CLOSED, label: "Closed on all sides" }] },
  ...dividerParams(true, "Compartments", 1, 1),
  { group: "Compartment walls", key: "loose", label: "Dividers", type: "choice", value: 0,
    options: [{ v: 0, label: "Fixed" }, { v: 1, label: "Removable" }], hint: "Fixed: with tabs through floor and walls" },
  { group: "Compartment walls", key: "div_low", label: "Lower than the box by", value: 0, min: 0, max: 200, step: 1 },
  ...shareParams,
  { group: "Size and joints", key: "outer", label: "The size is", type: "choice", value: 0,
    options: [{ v: 0, label: "Inside" }, { v: 1, label: "Outside" }], hint: "Outside: without a lift-off lid" },
  { group: "Size and joints", key: "finger", label: "Finger width", value: 10, min: 3, max: 50, step: 0.5 },
  { group: "Size and joints", key: "play", label: "Play of lid and loose dividers", value: 0.6, min: 0, max: 3, step: 0.1 },
  { group: "Lid details", ...GRIP, when: (P) => P.lid === LIFT },
  { group: "Lid details", key: "lid_text", label: "Text on the lid", type: "text", value: "", maxLength: 40, when: (P) => P.lid !== OPEN },
  { group: "Lid details", key: "lid_size", label: "Letter height", value: 12, min: 3, max: 80, step: 1, when: (P) => P.lid !== OPEN && !!P.lid_text },
  { group: "Text on the front", key: "text", label: "Text", type: "text", value: "", maxLength: 40 },
  { group: "Text on the front", key: "text_size", label: "Letter height", value: 10, min: 3, max: 80, step: 1, when: (P) => !!P.text },
  { group: "Handles and openings", key: "handles", label: "Hand holes left and right", type: "checkbox", value: 0, when: (P) => P.lid !== SLIDE },
  { group: "Handles and openings", key: "hand_w", label: "Their width", value: 90, min: 25, max: 150, step: 1, when: (P) => P.lid !== SLIDE && !!P.handles },
  { group: "Handles and openings", key: "hand_h", label: "Their height", value: 28, min: 12, max: 60, step: 1, when: (P) => P.lid !== SLIDE && !!P.handles },
  { group: "Handles and openings", key: "open_w", label: "Opening in the front", value: 0, min: 0, max: 500, step: 1, when: (P) => P.lid === OPEN,
    hint: "Its width, to reach in more easily. 0: none" },
  { group: "Handles and openings", key: "open_h", label: "Its depth", value: 30, min: 5, max: 300, step: 1, when: (P) => P.lid === OPEN && P.open_w > 0 },
  ...patternParams,
  ...sheetParams,
];
export const BOX_DEFAULTS = defaultsOf(BOX_PARAMS);

export function boxLayout(params) {
  const P = { ...BOX_DEFAULTS, ...params }, { t, lid } = P, warnings = [];
  // sliding lid: it runs between two strips on each side wall
  const strip = Math.max(5, 1.5 * t), slot = t + P.play;
  const above = { [OPEN]: 0, [LIFT]: t, [SLIDE]: 2 * strip + slot, [CLOSED]: t }[lid]; // what the lid takes of the height
  const W = P.outer ? P.w : P.w + 2 * t, D = P.outer ? P.d : P.d + 2 * t, H = P.outer ? P.h : P.h + t + above;
  const inner = [W - 2 * t, D - 2 * t, H - t - above];
  if (Math.min(...inner) < 5) throw new Error("the box is too small for this material");

  const zTop = lid === CLOSED ? H - t : H; // top of the joints between the walls
  const zFront = lid === SLIDE ? H - strip - slot : zTop; // the lid leaves above the front wall
  const front = fingers(t, zFront, P.finger), back = fingers(t, zTop, P.finger);
  const alongX = fingers(t, W - t, P.finger), alongY = fingers(t, D - t, P.finger);
  const frontH = lid === SLIDE ? zFront : H;

  // ---- what tabs, text and pattern have to stay clear of, per wall
  const keep = { front: [], back: [], left: [], right: [] };
  let opening = null, hand = null;
  if (lid === OPEN && P.open_w > 0) {
    const w = Math.min(P.open_w, W - 2 * t - 12), h = Math.min(P.open_h, H - t - 6);
    if (w > 10 && h > 3) {
      opening = rect((W - w) / 2, H - h, (W + w) / 2, H);
      keep.front.push(opening);
    } else warnings.push("no room for the opening in the front");
  }
  if (P.handles && lid !== SLIDE) {
    const w = Math.min(P.hand_w, D - 2 * t - 16), z1 = zTop - Math.max(12, above + 6), z0 = z1 - P.hand_h;
    if (w >= P.hand_h && z0 > t + 6) {
      hand = rect((D - w) / 2, z0, (D + w) / 2, z1);
      keep.left.push(hand);
      keep.right.push(hand);
    } else warnings.push("no room for the hand holes");
  }
  const textTop = opening ? opening[1] : frontH;
  const text = letters(P.text, P.text_size, W / 2, (textTop + t) / 2, W - 2 * t - 8, textTop - t - 6);
  if (P.text.trim() && !text.length) warnings.push("no room for the text on the front");
  if (text.length) keep.front.push(bounds(text));

  // ---- compartments
  const cols = shares(P.cols, P.cols_r, inner[0], t), rows = shares(P.rows, P.rows_r, inner[1], t);
  const h = inner[2] - P.div_low - (P.loose && lid !== OPEN ? P.play / 2 : 0);
  let grid = { parts: [], holes: { front: [], back: [], left: [], right: [], bottom: [] } };
  if (cols.length > 1 || rows.length > 1) {
    if (Math.min(...cols, ...rows) < 5) throw new Error("too many compartments for this size");
    if (h < 6) throw new Error("the dividers are too low");
    if (P.loose && (cols.length === 1 || rows.length === 1)) warnings.push("removable dividers only stand up if they cross each other");
    grid = dividers({
      x0: t, x1: W - t, y0: t, y1: D - t, z0: t, h, t, cols, rows,
      play: P.loose ? P.play : 0, tabs: P.loose ? null : { size: P.finger, keep },
    });
  }

  // ---- panels
  const parts = [];
  const panel = (name, w, hgt, cut, place, { flip, holes = [], engrave = [], out, tabs = [] }) => {
    const { outlines, holes: inside } = rectilinear([rect(0, 0, w, hgt)], [...cut, ...tabs]);
    const f = flip ? (l) => mirror(l, w) : (l) => l;
    parts.push({ name, outline: f(outlines[0]), pieces: outlines.length, holes: [...inside, ...holes].map(f), engrave: engrave.map(f), place, out });
  };
  const vertical = (list, w) => list.flatMap(([a, b]) => [rect(0, a, t, b), rect(w - t, a, w, b)]);
  const bottomTop = (list) => list.flatMap(([a, b]) => [rect(a, 0, b, t), ...(lid === CLOSED ? [rect(a, H - t, b, H)] : [])]);
  const margin = t + Math.max(4, P.pat_bar);
  const holesIn = (wall, w, z1) => pattern(P.pattern, [margin, margin, w - margin, z1 - Math.max(margin, lid === OPEN ? 0 : above + 4)],
    P.pat_size, P.pat_bar, [...keep[wall], ...grid.holes[wall]]);

  panel("Front", W, frontH, [...vertical(front.b, W), ...bottomTop(alongX.b), ...(opening ? [opening] : [])], facing.front(0, t),
    { holes: holesIn("front", W, lid === SLIDE ? H : frontH), engrave: text, out: [0, -1, 0], tabs: grid.holes.front });
  if (opening) {
    const [x0, z0, x1, z1] = opening, r = Math.min(8, (z1 - z0) / 2, (x1 - x0) / 4);
    parts[0].outline = roundCorners(parts[0].outline, [[x0, z0], [x1, z0], [x0, z1], [x1, z1]], r);
  }
  panel("Back", W, H, [...vertical(back.b, W), ...bottomTop(alongX.b)], facing.back(W, D - t),
    { flip: true, holes: holesIn("back", W, H), out: [0, 1, 0], tabs: grid.holes.back });

  const corners = (z0, z1) => [rect(0, z0, t, z1), rect(D - t, z0, D, z1)];
  const sideCuts = [
    ...front.a.map(([a, b]) => rect(0, a, t, b)), ...back.a.map(([a, b]) => rect(D - t, a, D, b)),
    ...corners(0, t), ...(lid === CLOSED ? corners(H - t, H) : []), ...bottomTop(alongY.b)];
  for (const [name, wall] of [["Left", "left"], ["Right", "right"]]) {
    const holes = holesIn(wall, D, H);
    if (hand) holes.push(hole(roundedRect(...hand, P.hand_h / 2)));
    panel(name, D, H, sideCuts, wall === "left" ? facing.left(D, 0, t) : facing.right(W - t),
      { flip: wall === "left", holes, out: [wall === "left" ? -1 : 1, 0, 0], tabs: grid.holes[wall] });
  }
  const plateCuts = [
    rect(0, 0, t, t), rect(W - t, 0, W, t), rect(0, D - t, t, D), rect(W - t, D - t, W, D),
    ...alongX.a.flatMap(([a, b]) => [rect(a, 0, b, t), rect(a, D - t, b, D)]),
    ...alongY.a.flatMap(([a, b]) => [rect(0, a, t, b), rect(W - t, a, W, b)])];
  // seen from below, so it is mirrored front to back
  const turn = ([x0, y0, x1, y1]) => rect(x0, D - y1, x1, D - y0);
  panel("Floor", W, D, plateCuts, facing.bottom(D, 0, t), { out: [0, 0, -1], tabs: grid.holes.bottom.map(turn) });
  parts.push(...grid.parts);

  // ---- lid
  const lidText = (y, maxH) => {
    const l = letters(P.lid_text, P.lid_size, W / 2, y, W - 4 * t - 6, maxH);
    if (P.lid_text.trim() && !l.length) warnings.push("no room for the text on the lid");
    return l;
  };
  if (lid === CLOSED) {
    panel("Top", W, D, plateCuts, facing.top(H - t), { engrave: lidText(D / 2, D - 4 * t), out: [0, 0, 1] });
  } else if (lid === LIFT) {
    const p = t + P.play / 2;
    // the text goes in front of the grip
    const r = P.grip ? Math.min(10, W / 6, D / 6) * (P.grip === 2 ? 1.3 : 1) : 0, room = D / 2 - r;
    parts.push(...liftLid({
      W, D, H, t, grip: P.grip, cover: roundedRect(0, 0, W, D, 0), plate: roundedRect(p, p, W - p, D - p, 0),
      engrave: P.grip ? lidText(room / 2, room - 6) : lidText(D / 2, D - 10),
    }));
  } else if (lid === SLIDE) {
    const zLow = zFront - strip, z1 = H - strip;
    for (const [side, x] of [["left", t], ["right", W - 2 * t]]) {
      const out = [side === "left" ? -0.5 : 0.5, 0, 0];
      const place = side === "left" ? facing.right(x) : facing.left(D, x, t), f = (l) => (side === "left" ? l : mirror(l, D));
      parts.push({ name: `Lower strip ${side}`, outline: f(roundedRect(t, zLow, D - t, zFront, 0)), holes: [], place, out });
      parts.push({ name: `Upper strip ${side}`, outline: f(roundedRect(0, z1, D - t, H, 0)), holes: [], place, out });
    }
    const p = t + P.play / 2, r = Math.min(9, inner[0] / 6, D / 8);
    parts.push({ name: "Sliding lid", outline: roundedRect(p, 0, W - p, D - t, 0), holes: [hole(circle(W / 2, r + 8, r))],
      engrave: lidText((D + 2 * r + 8) / 2, D - 2 * r - 24), place: facing.top(zFront), out: [0, -1.4, 0] });
  }
  return { parts, warnings, outside: [W, D, H + (lid === LIFT ? t : 0)], inside: inner,
    cells: cols.length * rows.length, smallest: [Math.min(...cols), Math.min(...rows)] };
}

