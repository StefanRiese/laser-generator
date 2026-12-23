// The parts as three.js objects: put together, or lying on their sheets.
import * as THREE from "three";
import { cross } from "./common.js";
import { area, inside } from "./shape.js";

const wood = new THREE.MeshStandardMaterial({ color: 0xdcb888, roughness: 0.8, side: THREE.DoubleSide });
const burnt = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.9, side: THREE.DoubleSide });
const ink = new THREE.MeshBasicMaterial({ color: 0x3a2413, side: THREE.DoubleSide });
const cuts = new THREE.LineBasicMaterial({ color: 0x4a2d16 });
const border = new THREE.LineBasicMaterial({ color: 0xd9661a });

const vec = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
/** Outlines with the holes that are in them, as three.js shapes. */
function shapes(loops) {
  const outer = loops.filter((l) => area(l) > 0), holes = loops.filter((l) => area(l) <= 0);
  return outer.map((o) => {
    const s = new THREE.Shape(vec(o));
    s.holes = holes.filter((h) => inside(o, ...h[0])).map((h) => new THREE.Path(vec(h)));
    return s;
  });
}
const segments = (points) => new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3)), cuts);

/** A flat piece lying at z = 0 to t, engraved and cut lines on its upper side. */
function flat({ outline, holes = [], engrave = [], lines = [] }, t) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shapes([outline, ...holes]), { depth: t, bevelEnabled: false }), [wood, burnt]));
  if (engrave.length) {
    const e = new THREE.Mesh(new THREE.ShapeGeometry(shapes(engrave)), ink);
    e.position.z = t + 0.06;
    g.add(e);
  }
  if (lines.length) g.add(segments(lines.flatMap((l) => l.flatMap(([x, y]) => [x, y, t + 0.06]))));
  return g;
}

function placed(g, { o, x, y }) {
  const z = cross(x, y);
  g.matrixAutoUpdate = false;
  g.matrix.set(x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2], 0, 0, 0, 1);
  return g;
}

/** A bent corner of the wall with its cuts. */
function bent({ cx, cy, a0, R, t, z0, z1, lines }) {
  const n = 24, pos = [], faces = [], edges = [];
  const p = (i, r, z) => { const a = a0 + (i / n) * (Math.PI / 2); return [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; };
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    for (const r of [R, R - t]) quad(faces, p(i, r, z0), p(i + 1, r, z0), p(i + 1, r, z1), p(i, r, z1));
    for (const z of [z0, z1]) quad(edges, p(i, R - t, z), p(i, R, z), p(i + 1, R, z), p(i + 1, R - t, z));
  }
  const g = new THREE.Group();
  for (const [list, m] of [[faces, wood], [edges, burnt]]) {
    const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, m));
  }
  for (const l of lines) for (const [k, z] of l) for (const r of [R + 0.06]) pos.push(...p(k * n, r, z));
  g.add(segments(pos));
  return g;
}

/** All parts where they belong; spread(k) pulls them apart, k from 0 to 1. */
export function assembled({ parts }, t) {
  const root = new THREE.Group();
  for (const part of parts) {
    const g = new THREE.Group();
    g.name = part.name;
    if (part.view) g.add(...part.view.flats.map((f) => placed(flat(f, t), f.place)), ...part.view.bends.map(bent));
    else g.add(placed(flat(part, t), part.place));
    root.add(g);
  }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  root.position.set(-c.x, -c.y, 0);
  const far = Math.max(size.x, size.y, size.z) * 0.5;
  root.userData.spread = (k) => {
    parts.forEach(({ out }, i) => root.children[i].position.set(out[0] * far * k, out[1] * far * k, out[2] * far * k));
    // nothing goes below the floor grid
    root.position.z = Math.max(0, ...parts.map(({ out }) => -out[2])) * far * k;
  };
  return root;
}

/** The sheets side by side, as they are cut. */
export function laidOut(list, t) {
  const root = new THREE.Group(), perRow = Math.ceil(Math.sqrt(list.length));
  let x = 0, y = 0, high = 0;
  list.forEach((s, i) => {
    if (i && i % perRow === 0) { x = 0; y -= high + 30; high = 0; }
    const g = new THREE.Group();
    g.position.set(x, y - s.h, 0);
    for (const { shape } of s.parts) g.add(flat(shape, t));
    g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[0, 0], [s.w, 0], [s.w, s.h], [0, s.h]].map(([a, b]) => new THREE.Vector3(a, b, 0))), border));
    root.add(g);
    x += s.w + 30;
    high = Math.max(high, s.h);
  });
  root.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
  root.position.set(-c.x, -c.y, 0);
  return root;
}

export function dispose(root) {
  root.traverse((o) => o.geometry?.dispose());
}
