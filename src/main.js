import * as THREE from "three";
import { strToU8, zipSync } from "fflate";
import { createGenerator, addToggle, addSlider } from "3d-generator";
import fontUrl from "@fontsource/roboto/files/roboto-latin-700-normal.woff?url";
import { KINDS } from "./kinds.js";
import { MATERIAL_KEYS } from "./common.js";
import { sheets, cutLength } from "./sheet.js";
import { svg, dxf } from "./files.js";
import { setFont } from "./text.js";
import { assembled, laidOut, dispose } from "./scene.js";
import { version } from "../package.json";

const font = fetch(fontUrl).then((r) => r.arrayBuffer()).then(setFont);
const holder = new THREE.Group(); // what is shown
let form, sheetView, spread;

// The material is the same whatever is made of it: samples and the other kinds take it over.
let material = {}, lastKind = null;
const kinds = Object.fromEntries(Object.entries(KINDS).map(([k, K]) => [k, {
  ...K, presets: K.presets.map(({ name, values }) => ({ name, get values() { return { ...values, ...material }; } })),
}]));
/** Takes the material along to a kind that was just opened; true if that changed it. */
function carryMaterial(kind, P) {
  const opened = lastKind !== null && lastKind !== kind;
  lastKind = kind;
  if (opened && MATERIAL_KEYS.some((k) => P[k] !== material[k])) return true;
  material = Object.fromEntries(MATERIAL_KEYS.map((k) => [k, P[k]]));
  return false;
}

function setup({ form: f, page, viewer, refresh }) {
  form = f;
  viewer.scene.add(holder);
  // the sheets are seen from above
  const { frame, camera, controls } = viewer;
  viewer.frame = (model) => {
    frame(model);
    if (!sheetView.checked) return;
    const { x, y } = controls.target, s = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    const high = (Math.max(s.y, s.x / camera.aspect) * 1.25) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(x, y - high * 0.02, high);
    controls.update();
  };
  sheetView = addToggle(page.toggles, "Cutting sheets", false, (on) => {
    spread.closest("label").hidden = on;
    refresh({ frame: true });
  });
  spread = addSlider(page.toggles, "Pull apart", 0, (k) => holder.children[0]?.userData.spread?.(k));
  spread.addEventListener("change", () => viewer.frame(holder.children[0])); // let go: everything in the picture again
}

const mm = (v) => String(Math.round(v * 10) / 10);
const size = (list) => `${list.map(mm).join(" × ")} mm`;
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function summary({ note, inside, outside, cells, smallest, parts }, list) {
  const lines = [];
  if (note) lines.push(note);
  if (inside) lines.push(`Inside <strong>${size(inside)}</strong>, outside ${size(outside)}`);
  if (cells > 1) lines.push(`${count(cells, "compartment")}, the smallest ${size(smallest)}`);
  lines.push(`${count(parts.length, "part")} on <strong>${count(list.length, "sheet")}</strong>, ${mm(cutLength(list) / 1000)} m to cut`);
  return lines.join("<br>");
}

createGenerator({
  page: {
    title: "Laser Generator",
    sub: "Boxes, dividers and stands for the laser cutter, from plywood, MDF or acrylic. All values in mm.",
    repo: "laser-generator",
    version,
  },
  store: "laser-generator",
  kinds,
  view: { grid: 1000 },
  delay: 150,
  setup,
  async build({ kind, P }) {
    await font;
    if (carryMaterial(kind, P)) {
      P = { ...P, ...material };
      form.replace(P); // builds once more, with the same result
    }
    const L = KINDS[kind].layout(P), list = sheets(L.parts, P);
    const model = sheetView.checked ? laidOut(list, P.t) : assembled(L, P.t);
    model.userData.spread?.(Number(spread.value));
    for (const c of holder.children) dispose(c);
    holder.clear();
    holder.add(model);
    const big = list.filter((s) => s.tooBig).flatMap((s) => s.parts.map((p) => p.shape.name));
    const warnings = [...L.warnings];
    if (big.length) warnings.push(`bigger than the laser bed: ${big.join(", ")}`);
    return { model, warnings, summary: summary(L, list), list };
  },
  exports({ kind, P, result }) {
    if (!result?.list) return [];
    const { list } = result, base = KINDS[kind].file?.(P) ?? [kind, ...["w", "d", "h"].filter((k) => k in P).map((k) => mm(P[k]))].join("_");
    const name = (i) => (list.length > 1 ? `${base}_sheet${i + 1}` : base);
    const image = (i) => svg(list[i], name(i));
    const save = (i, label, part) => [
      { part, label, file: `${name(i)}.svg`, make: () => new Blob([image(i)], { type: "image/svg+xml" }) },
      { part, label: "DXF", file: `${name(i)}.dxf`, make: () => new Blob([dxf(list[i])], { type: "image/vnd.dxf" }) },
    ];
    if (list.length === 1) {
      const [a, b] = save(0, "Cutting sheet (.svg)");
      return [{ ...a, primary: true }, { ...b, label: "Cutting sheet (.dxf)" }];
    }
    return [
      { primary: true, label: `All ${list.length} sheets (.zip)`, file: `${base}.zip`, make: () => new Blob([zipSync(Object.fromEntries(
        list.flatMap((s, i) => [[`${name(i)}.svg`, strToU8(image(i))], [`${name(i)}.dxf`, strToU8(dxf(s))]])))], { type: "application/zip" }) },
      ...list.flatMap((_, i) => save(i, "SVG", `Sheet ${i + 1}`)),
    ];
  },
});
