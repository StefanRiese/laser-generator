// Flat shapes. A loop is a closed list of points [x, y]; outlines run
// counter-clockwise, holes clockwise, so the material is always on the left.

const snap = (v) => Math.round(v * 1e5) / 1e5;

/** Rectangle x0…x1, y0…y1 for `rectilinear`. */
export const rect = (x0, y0, x1, y1) => [x0, y0, x1, y1];

/** Loops of all `add` rectangles together minus the `cut` rectangles: { outlines, holes }. */
export function rectilinear(add, cut = []) {
  const clean = (list) => list.map((r) => r.map(snap)).filter((r) => r[2] > r[0] && r[3] > r[1]);
  const A = clean(add), B = clean(cut);
  const axis = (i) => [...new Set([...A, ...B].flatMap((r) => [r[i], r[i + 2]]))].sort((a, b) => a - b);
  const xs = axis(0), ys = axis(1), nx = xs.length - 1, ny = ys.length - 1;
  const covers = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
  const solid = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2;
      solid[i * ny + j] = A.some((r) => covers(r, x, y)) && !B.some((r) => covers(r, x, y));
    }
  }
  const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && solid[i * ny + j];

  // sides between material and air, by the grid point they start from
  const from = new Map();
  const key = (i, j) => i * (ny + 1) + j;
  const side = (i, j, di, dj) => {
    const k = key(i, j);
    if (!from.has(k)) from.set(k, []);
    from.get(k).push({ i, j, di, dj });
  };
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (!at(i, j)) continue;
      if (!at(i, j - 1)) side(i, j, 1, 0);
      if (!at(i + 1, j)) side(i + 1, j, 0, 1);
      if (!at(i, j + 1)) side(i + 1, j + 1, -1, 0);
      if (!at(i - 1, j)) side(i, j + 1, 0, -1);
    }
  }
  const outlines = [], holes = [];
  for (const starts of from.values()) {
    while (starts.length) {
      const loop = [];
      let e = starts.pop();
      const first = key(e.i, e.j);
      for (;;) {
        loop.push([xs[e.i], ys[e.j]]);
        const k = key(e.i + e.di, e.j + e.dj);
        if (k === first) break;
        const next = from.get(k);
        // where two corners touch, stay on the same piece: turn left
        const left = next.findIndex((n) => n.di === -e.dj && n.dj === e.di);
        e = next.splice(next.length > 1 && left >= 0 ? left : 0, 1)[0];
      }
      const l = tidy(loop);
      (area(l) > 0 ? outlines : holes).push(l);
    }
  }
  return { outlines, holes };
}

/** Without double points and points on a straight line. */
export function tidy(loop) {
  let p = loop.filter((a, i) => { const b = loop[(i + 1) % loop.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; });
  p = p.filter((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    return Math.abs(ux * vy - uy * vx) > 1e-7 * Math.hypot(ux, uy) * Math.hypot(vx, vy) || ux * vx + uy * vy < 0;
  });
  return p;
}

export function area(loop) {
  let s = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) s += loop[j][0] * loop[i][1] - loop[i][0] * loop[j][1];
  return s / 2;
}

export function bounds(loops) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of loops) {
    for (const [x, y] of l) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return [x0, y0, x1, y1];
}

export function inside(loop, x, y) {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i], [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Moves a loop away from the material by d (into it if negative); corners stay sharp. */
export function offset(loop, d) {
  const p = tidy(loop), n = p.length;
  if (!d) return p;
  return p.map((b, i) => {
    const a = p[(i + n - 1) % n], c = p[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n1 = [(b[1] - a[1]) / l1, (a[0] - b[0]) / l1], n2 = [(c[1] - b[1]) / l2, (b[0] - c[0]) / l2];
    const k = d / Math.max(0.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k];
  });
}

/** Points of an arc round (cx, cy) from angle a0 to a1, both ends included. */
export function arc(cx, cy, r, a0, a1) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (2 * Math.acos(1 - Math.min(0.5, 0.01 / Math.max(r, 0.02))))));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

export const circle = (cx, cy, r) => arc(cx, cy, r, 0, 2 * Math.PI).slice(0, -1);
export const hole = (loop) => (area(loop) > 0 ? [...loop].reverse() : loop);

export function roundedRect(x0, y0, x1, y1, r) {
  const q = Math.PI / 2, R = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  if (R < 1e-6) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return tidy([
    ...arc(x1 - R, y0 + R, R, -q, 0), ...arc(x1 - R, y1 - R, R, 0, q),
    ...arc(x0 + R, y1 - R, R, q, 2 * q), ...arc(x0 + R, y0 + R, R, 2 * q, 3 * q)]);
}

/** Rounds the corners of a loop that are at one of the points `where`. */
export function roundCorners(loop, where, r) {
  const n = loop.length;
  return tidy(loop.flatMap((b, i) => {
    if (r <= 0 || !where.some((w) => Math.hypot(w[0] - b[0], w[1] - b[1]) < 1e-3)) return [b];
    const a = loop[(i + n - 1) % n], c = loop[(i + 1) % n];
    const u = [Math.sign(a[0] - b[0]), Math.sign(a[1] - b[1])], v = [Math.sign(c[0] - b[0]), Math.sign(c[1] - b[1])];
    const m = [b[0] + (u[0] + v[0]) * r, b[1] + (u[1] + v[1]) * r];
    const a0 = Math.atan2(-v[1], -v[0]);
    let d = Math.atan2(-u[1], -u[0]) - a0;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    return arc(m[0], m[1], r, a0, a0 + d);
  }));
}

/** Rounds all corners that stick out, whatever their angle, but not those for which keep(point) is true. */
export function fillet(loop, r, keep = () => false) {
  const n = loop.length;
  if (!r) return tidy(loop);
  return tidy(loop.flatMap((b, i) => {
    const a = loop[(i + n - 1) % n], c = loop[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc];
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2;
    if (v[0] * u[1] - v[1] * u[0] <= 0 || half > 1.45 || keep(b)) return [b];
    const d = Math.min(r / Math.tan(half), 0.45 * la, 0.45 * lc), R = d * Math.tan(half), k = R / Math.sin(half) / Math.hypot(u[0] + v[0], u[1] + v[1]);
    const m = [b[0] + (u[0] + v[0]) * k, b[1] + (u[1] + v[1]) * k];
    const a0 = Math.atan2(b[1] + u[1] * d - m[1], b[0] + u[0] * d - m[0]);
    let turn = Math.atan2(b[1] + v[1] * d - m[1], b[0] + v[0] * d - m[0]) - a0;
    if (turn < 0) turn += 2 * Math.PI;
    return arc(m[0], m[1], R, a0, a0 + turn);
  }));
}

/** Mirrored left to right within the width w. */
export const mirror = (loop, w) => loop.map(([x, y]) => [w - x, y]).reverse();
export const move = (loop, dx, dy) => loop.map(([x, y]) => [x + dx, y + dy]);
export const overlap = (a, b, gap = 0) => a[0] < b[2] + gap && a[2] > b[0] - gap && a[1] < b[3] + gap && a[3] > b[1] - gap;
