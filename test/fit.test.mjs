// Puts every design together in space: no two parts may share a place, and the
// joints may not leave gaps in the walls.
import test from "node:test";
import assert from "node:assert/strict";
import { at, random } from "./helpers.mjs";
import { KINDS } from "../src/kinds.js";
import { area, bounds, inside, overlap } from "../src/shape.js";

function check(kind, values, label, points = 6000) {
  const K = KINDS[kind], P = { ...K.defaults, ...values }, L = K.layout(P), { parts } = L, t = P.t;
  for (const p of parts) {
    assert.ok(p.outline?.length >= 3 && area(p.outline) > 0, `${label}: outline of ${p.name}`);
    assert.ok((p.pieces ?? 1) === 1, `${label}: ${p.name} falls apart`);
    for (const h of p.holes) {
      assert.ok(area(h) < 0, `${label}: direction of a hole in ${p.name}`);
      assert.ok(h.every(([x, y]) => inside(p.outline, x, y)), `${label}: hole beyond ${p.name}`);
    }
    const b = p.holes.map((h) => bounds([h]));
    // honeycomb cells overlap as rectangles, so look at the corners
    b.forEach((x, i) => b.forEach((y, j) => {
      if (i < j && overlap(x, y)) assert.ok(!p.holes[i].some((q) => inside(p.holes[j], ...q)) && !p.holes[j].some((q) => inside(p.holes[i], ...q)), `${label}: holes overlap in ${p.name}`);
    }));
  }
  if (!L.outside) return L;
  const rnd = random(7), [W, D, H] = L.outside, seen = new Set();
  for (let i = 0; i < points; i++) {
    const p = [rnd() * W, rnd() * D, rnd() * (H + 3 * t)];
    // half of the points near the edges, where the joints are
    if (i % 2) { const k = Math.floor(rnd() * 3), s = [W, D, H][k]; p[k] = rnd() < 0.5 ? rnd() * t : s - rnd() * t; }
    const hit = at(parts, t, p);
    assert.ok(hit.length < 2, `${label}: ${hit.join(" and ")} overlap at ${p.map((v) => v.toFixed(2))}`);
    hit.forEach((n) => seen.add(n));
  }
  return L;
}

for (const kind of Object.keys(KINDS)) {
  test(`samples: ${kind}`, () => {
    check(kind, {}, `${kind} defaults`);
    for (const p of KINDS[kind].presets) {
      const L = check(kind, p.values, p.name);
      assert.deepEqual(L.warnings, [], p.name);
    }
  });
}

test("walls have no gaps: every point of the shell belongs to exactly one part", () => {
  const rnd = random(3);
  for (const values of [{ lid: 3 }, { lid: 0 }, { lid: 3, w: 41, d: 63, h: 27, t: 5, finger: 7 }, { lid: 0, cols: 3, rows: 2 }]) {
    const P = { ...KINDS.box.defaults, ...values }, { parts, outside: [W, D, H] } = KINDS.box.layout(P), t = P.t;
    for (let i = 0; i < 20000; i++) {
      const p = [rnd() * W, rnd() * D, rnd() * H], k = Math.floor(rnd() * (P.lid === 3 ? 6 : 5));
      if (k < 2) p[0] = k ? W - rnd() * t : rnd() * t;
      else if (k < 4) p[1] = k === 3 ? D - rnd() * t : rnd() * t;
      else p[2] = k === 4 ? rnd() * t : H - rnd() * t;
      assert.equal(at(parts, t, p).length, 1, `${JSON.stringify(values)} at ${p.map((v) => v.toFixed(2))}`);
    }
  }
});

for (const big of [false, true]) test(`the bent wall closes round the box, in ${big ? "two halves" : "one piece"}`, () => {
  const P = { ...KINDS.round.defaults, ...(big ? { w: 180, d: 120 } : {}) }, { parts, outside: [W, D] } = KINDS.round.layout(P), t = P.t, z = P.h; // above the floor's tabs
  const wall = parts.filter((p) => p.name.startsWith("Wall")), R = P.r + t;
  for (let i = 0; i < 4000; i++) { // along the middle of the material
    const k = i / 4000, per = 2 * (W + D);
    let s = k * per, p;
    if (s < W) p = [s, t / 2]; else if ((s -= W) < D) p = [W - t / 2, s]; else if ((s -= D) < W) p = [s, D - t / 2]; else p = [t / 2, s - W];
    const cx = Math.min(Math.max(p[0], R), W - R), cy = Math.min(Math.max(p[1], R), D - R);
    if (cx !== p[0] && cy !== p[1]) { const a = Math.atan2(p[1] - cy, p[0] - cx); p = [cx + (R - t / 2) * Math.cos(a), cy + (R - t / 2) * Math.sin(a)]; }
    assert.equal(at(wall, t, [p[0] + 1e-5, p[1] + 1e-5, z]).length, 1, `gap at ${p}`);
  }
  assert.equal(wall.length, big ? 2 : 1);
  const across = wall.reduce((sum, p) => { const [x0, , x1] = bounds([p.outline]); return sum + x1 - x0 - 4; }, 0);
  const length = 2 * (W - 2 * R) + 2 * (D - 2 * R) + 2 * Math.PI * (R - t / 2);
  assert.ok(Math.abs(across - length) < 1e-3, "length of the wall");
});

test("stands: the device fits, does not tip over, and all tabs sit in their holes", () => {
  const K = KINDS.stand, rnd = random(5);
  const cases = K.presets.map((p) => p.values);
  for (let i = 0; i < 60; i++) cases.push({ w: 70 + rnd() * 250, h: 70 + rnd() * 250, th: 6 + rnd() * 40, tilt: 25 + rnd() * 55, lift: rnd() * 40, t: 2 + rnd() * 3 });
  for (let i = 0; i < 40; i++) cases.push({ type: 1, ld: 170 + rnd() * 200, lw: 250 + rnd() * 150, lh: 50 + rnd() * 150, la: rnd() * 35, t: 3 + rnd() * 2 });
  for (const values of cases) {
    const P = { ...K.defaults, ...values }, { parts, device: d, outside: [W, D] } = K.layout(P), label = JSON.stringify(values);
    const side = parts[0], tabs = side.holes.filter((h) => h.length === 4);
    for (const h of tabs) {
      const c = [0, 1].map((k) => h.reduce((s, p) => s + p[k], 0) / 4);
      assert.equal(at(parts, P.t, [P.type === 2 ? (P.base - P.hx) / 2 + P.t / 2 : P.t / 2, ...c]).length, 1, `${label}: empty hole`);
    }
    if (!d) continue;
    for (let i = 0; i < 1500; i++) {
      const p = [rnd() * W, ...d.at(0.01 + rnd() * (d.th - 0.02), 0.01 + rnd() * d.h)];
      assert.deepEqual(at(parts, P.t, p), [], `${label}: in the way of the device`);
    }
    assert.ok(d.centre > 5 && d.centre < D - 5, `${label}: tips over, ${d.centre} of ${D}`);
  }
});

for (let part = 0; part < 4; part++) {
  test(`random settings ${part + 1}`, () => {
    const rnd = random(100 + part);
    let built = 0;
    for (let n = 0; n < 150; n++) {
      const kind = ["box", "box", "round", "drawer", "stand", "stand"][n % 6], values = {};
      for (const p of KINDS[kind].params) {
        if (rnd() < 0.5 || p.key.startsWith("sheet")) continue;
        if (p.options) values[p.key] = p.options[Math.floor(rnd() * p.options.length)].v;
        else if (p.type === "checkbox") values[p.key] = rnd() < 0.5 ? 1 : 0;
        else if (p.type === "text") values[p.key] = p.key.endsWith("_r") ? "" : "Text";
        else { const max = Math.min(p.max, p.value * 2.5 + 5); values[p.key] = Math.round((p.min + rnd() * (max - p.min)) / p.step) * p.step; }
      }
      try { check(kind, values, `${kind} ${JSON.stringify(values)}`, 1200); built++; } catch (e) {
        // sizes that cannot work have to say so, everything else is a mistake
        if (!/^(the box is too|too many|the dividers are|the stand is too|one compartment)/.test(e.message)) throw e;
      }
    }
    assert.ok(built > 60, `only ${built} built`);
  });
}
