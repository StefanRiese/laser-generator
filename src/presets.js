// Samples to start from: what differs from the defaults of their kind.
export const BOX_PRESETS = [
  { name: "Small box with lid", values: {} },
  { name: "Gift box with a name", values: { w: 120, d: 120, h: 70, lid_text: "For you", lid_size: 14, grip: 2 } },
  { name: "Tea box, 8 kinds", values: { w: 292, d: 150, h: 70, cols: 4, rows: 2, text: "TEA", text_size: 16 } },
  { name: "Pencil box, sliding lid", values: { w: 200, d: 60, h: 35, lid: 2, lid_text: "Pencils", lid_size: 14 } },
  { name: "Domino box, sliding lid", values: { w: 110, d: 55, h: 40, lid: 2 } },
  { name: "Two decks of cards", values: { w: 137, d: 92, h: 24, cols: 2, handles: 0, finger: 8 } },
  { name: "Sorting tray for screws", values: { w: 240, d: 160, h: 30, lid: 0, cols: 6, rows: 4 } },
  { name: "Desk organizer", values: { w: 220, d: 110, h: 90, lid: 0, rows: 2, cols_r: "1 1 2", cols: 3, open_w: 120, open_h: 35, div_low: 10 } },
  { name: "Tray with removable dividers", values: { w: 260, d: 180, h: 45, lid: 0, cols: 3, rows: 3, loose: 1, div_low: 5 } },
  { name: "Tool crate with hand holes", values: { w: 280, d: 200, h: 130, lid: 0, handles: 1, finger: 15, t: 4 } },
  { name: "Magazine holder", values: { w: 80, d: 240, h: 250, lid: 0, open_w: 60, open_h: 120, finger: 15 } },
  { name: "Lamp, honeycomb", values: { w: 110, d: 110, h: 180, lid: 1, grip: 0, pattern: 1, pat_size: 16, pat_bar: 4 } },
  { name: "Case with air slots", values: { w: 100, d: 70, h: 35, lid: 1, grip: 0, pattern: 3, pat_size: 3, pat_bar: 4, finger: 8 } },
  { name: "Moneybox-style cube, closed", values: { w: 90, d: 90, h: 90, lid: 3 } },
];
export const ROUND_PRESETS = [
  { name: "Tin with lid", values: {} },
  { name: "Pen holder", values: { w: 85, d: 75, h: 100, r: 20, lid: 0 } },
  { name: "Cookie box", values: { w: 180, d: 120, h: 70, r: 40, grip: 2, text: "Cookies", text_size: 16 } },
  { name: "Lantern with slots", values: { w: 110, d: 110, h: 150, r: 30, lid: 0, pattern: 3, pat_size: 6, pat_bar: 5 } },
  { name: "Cover for a flower pot", values: { w: 140, d: 140, h: 120, r: 45, lid: 0, pattern: 1, pat_size: 12 } },
];
export const DRAWER_PRESETS = [
  { name: "Desk drawer", values: { rows_r: "2 1 1", rows: 3 } },
  { name: "Cutlery", values: { w: 370, d: 280, h: 45, cols: 4, rows_r: "3 1", rows: 2 } },
  { name: "Socks and underwear", values: { w: 360, d: 280, h: 90, cols: 6, rows: 4 } },
  { name: "Small parts", values: { w: 250, d: 200, h: 25, cols: 8, rows: 6 } },
  { name: "Bottles in a crate", values: { w: 270, d: 180, h: 120, cols: 3, rows: 2 } },
];
export const STAND_PRESETS = [
  { name: "Phone, upright", values: {} },
  { name: "Phone, on its side", values: { w: 155, h: 75, tilt: 65 } },
  { name: "Tablet", values: { w: 250, h: 175, th: 10, tilt: 65 } },
  { name: "Tablet, for drawing", values: { w: 250, h: 175, th: 10, tilt: 28, cable: 0, lift: 5 } },
  { name: "Cookbook", values: { w: 220, h: 280, th: 35, tilt: 68, cable: 0, lift: 5, lip: 20 } },
  { name: "Laptop", values: { type: 1 } },
  { name: "Laptop, high, for a separate keyboard", values: { type: 1, lh: 140, la: 15 } },
  { name: "Headphones", values: { type: 2 } },
];
