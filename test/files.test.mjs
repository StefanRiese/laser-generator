import test from "node:test";
import assert from "node:assert/strict";
import "./helpers.mjs";
import { KINDS } from "../src/kinds.js";
import { sheets, cutShape } from "../src/sheet.js";
import { svg, dxf } from "../src/files.js";
import { area, bounds, overlap, offset, circle, hole } from "../src/shape.js";
import { SLOTS } from "../src/fit.js";

const make = (kind, values = {}) => { const P = { ...KINDS[kind].defaults, ...values }; return { P, L: KINDS[kind].layout(P) }; };

test("the width of the cut is added outside and taken off holes", () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.ok(Math.abs(area(offset(sq, 0.1)) - 10.2 ** 2) < 1e-9);
  assert.ok(Math.abs(area(offset(hole(sq), 0.1)) + 9.8 ** 2) < 1e-9);
  const b = bounds([offset(circle(0, 0, 5), 0.1)]);
  assert.ok(Math.abs(b[2] - 5.1) < 2e-3);
});

test("finger and gap fit exactly once the cut is burnt away", () => {
  const { P, L } = make("box", { lid: 0 }), front = L.parts.find((p) => p.name === "Front");
  const drawn = cutShape(front, P.kerf).outline, burnt = offset(drawn, -P.kerf / 2);
  assert.equal(burnt.length, front.outline.length);
  burnt.forEach((p, i) => assert.ok(Math.hypot(p[0] - front.outline[i][0], p[1] - front.outline[i][1]) < 1e-6));
});

test("the comb is drawn without compensation, each slot narrower by its value", () => {
  const { P, L } = make("fit"), comb = cutShape(L.parts[0], P.kerf).outline;
  const xs = [...new Set(comb.filter(([, y]) => Math.abs(y - 18) < 1e-6).map(([x]) => x))].sort((a, b) => a - b);
  assert.equal(xs.length, 2 * SLOTS);
  for (let i = 0; i < SLOTS; i++) assert.ok(Math.abs(xs[2 * i + 1] - xs[2 * i] - (P.t - i * 0.05)) < 1e-4);
});

test("parts lie on their sheets without touching, none is lost", () => {
  for (const [kind, K] of Object.entries(KINDS)) {
    for (const s of [{}, ...K.presets.map((p) => p.values)]) {
      const { P, L } = make(kind, s), list = sheets(L.parts, P);
      assert.deepEqual(list.flatMap((x) => x.parts.map((p) => p.index)).sort((a, b) => a - b), L.parts.map((_, i) => i));
      for (const sheet of list) {
        const b = sheet.parts.map((p) => bounds([p.shape.outline]));
        for (const r of b) assert.ok(r[0] > P.gap - 1e-6 && r[1] > P.gap - 1e-6 && r[2] < sheet.w - P.gap + 1e-6 && r[3] < sheet.h - P.gap + 1e-6);
        b.forEach((x, i) => b.forEach((y, j) => i < j && assert.ok(!overlap(x, y, P.gap - 1e-6), `${kind} ${JSON.stringify(s)}`)));
      }
      assert.ok(!list.some((x) => x.tooBig), `${kind} ${JSON.stringify(s)}: sample does not fit on the default bed`);
    }
  }
});

test("a part bigger than the bed gets a sheet of its own", () => {
  const { P, L } = make("box", { w: 500 });
  assert.ok(sheets(L.parts, P).some((s) => s.tooBig));
});

test("SVG and DXF: size in mm, layers in the order of the work", () => {
  const { P, L } = make("round", { text: "A & B" }), list = sheets(L.parts, P);
  const all = list.map((s, i) => svg(s, `Sheet <${i}>`)).join("");
  assert.match(all, /width="380mm" height="290mm" viewBox="0 0 380 290"/);
  assert.ok(!/NaN|Infinity|undefined|<0>/.test(all));
  const one = svg(list.find((s) => s.parts.some((p) => p.shape.engrave.length)), "x");
  assert.ok(one.indexOf('id="engrave"') < one.indexOf('id="cut-inside"') && one.indexOf('id="cut-inside"') < one.indexOf('id="cut-outside"'));
  const d = list.map(dxf).join("");
  assert.ok(!/NaN|undefined/.test(d));
  assert.equal(d.match(/^POLYLINE/gm).length, d.match(/^SEQEND/gm).length);
});
