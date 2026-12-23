// SVG and DXF of a sheet, 1 unit = 1 mm. In the order of the work: engraving,
// cuts inside the parts, then the outlines, each in its own colour or layer.
const n = (v) => String(Math.round(v * 1000) / 1000 || 0);
const xml = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function svg({ w, h, parts }, title) {
  const path = (l, closed) => `M${l.map(([x, y]) => `${n(x)} ${n(h - y)}`).join("L")}${closed ? "Z" : ""}`;
  const group = (id, attrs, make) => {
    const list = parts.map(({ shape }) => ({ name: shape.name, d: make(shape) })).filter((x) => x.d);
    return list.length ? `  <g id="${id}" ${attrs}>\n${list.map((x) => `    <path d="${x.d}"><title>${xml(x.name)}</title></path>`).join("\n")}\n  </g>\n` : "";
  };
  const line = (color) => `fill="none" stroke="${color}" stroke-width="0.1"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}mm" height="${n(h)}mm" viewBox="0 0 ${n(w)} ${n(h)}">
  <title>${xml(title)}</title>
${group("engrave", 'fill="#000000" stroke="none"', (s) => s.engrave.map((l) => path(l, true)).join(""))
}${group("cut-inside", line("#0000ff"), (s) => [...s.holes.map((l) => path(l, true)), ...s.lines.map((l) => path(l, false))].join(""))
}${group("cut-outside", line("#ff0000"), (s) => path(s.outline, true))}</svg>
`;
}

export function dxf({ parts }) {
  const out = [], put = (...pairs) => { for (let i = 0; i < pairs.length; i += 2) out.push(pairs[i], pairs[i + 1]); };
  const LAYERS = { ENGRAVE: 7, CUT_INSIDE: 5, CUT_OUTSIDE: 1 };
  put(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 4, 0, "ENDSEC");
  put(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, 3);
  for (const [name, color] of Object.entries(LAYERS)) put(0, "LAYER", 2, name, 70, 0, 62, color, 6, "CONTINUOUS");
  put(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  const line = (layer, l, closed) => {
    put(0, "POLYLINE", 8, layer, 66, 1, 10, 0, 20, 0, 30, 0, 70, closed ? 1 : 0);
    for (const [x, y] of l) put(0, "VERTEX", 8, layer, 10, n(x), 20, n(y), 30, 0);
    put(0, "SEQEND", 8, layer);
  };
  for (const { shape: s } of parts) for (const l of s.engrave) line("ENGRAVE", l, true);
  for (const { shape: s } of parts) {
    for (const l of s.holes) line("CUT_INSIDE", l, true);
    for (const l of s.lines) line("CUT_INSIDE", l, false);
  }
  for (const { shape: s } of parts) line("CUT_OUTSIDE", s.outline, true);
  put(0, "ENDSEC", 0, "EOF");
  return `${out.join("\r\n")}\r\n`;
}
