<p align="center"><img src="public/logo.svg" alt="Laser Generator logo" width="120" height="120"></p>

# Laser Generator

**[Open the generator](https://stefanriese.github.io/laser-generator/)**

Boxes, rounded boxes with a bendable wall, drawer dividers and stands for the laser cutter. It runs in your browser: set the size,
see it put together in 3D, download the cutting sheets as SVG or DXF. Nothing is uploaded.

| | Light mode | Dark mode |
|---|---|---|
| **Put together** | ![Box with six compartments pulled apart in the 3D view](docs/screenshot.png) | ![Rounded box with a lid in dark mode](docs/screenshot-dark.png) |
| **To cut** | ![All parts of a box on two cutting sheets](docs/screenshot-sheets.png) | ![Drawer dividers in dark mode](docs/screenshot-drawer-dark.png) |
| **Stands** | ![Phone stand with an opening for the cable](docs/screenshot-stand.png) | ![Tablet stand for drawing in dark mode](docs/screenshot-stand-dark.png) |

## What you can make

**Box** – with finger joints. Open, with a lift-off lid, a sliding lid, or closed on all sides. Compartments of equal or
different size, with dividers that are fixed with tabs or can be taken out. Extras: engraved text, hand holes, an opening in
the front, a pattern of holes in the walls.

**Rounded box** – one long wall with fine cuts in the corners, so that it bends round the floor. A dovetail seam closes it at the back.
If the wall is longer than the laser bed it becomes a front and a back half.

**Dividers** – only the grid, for a drawer or a box you already have.

**Stand** – for a phone, tablet or book, for a laptop, or for headphones: two side plates joined by panels. Enter the size of the
device and the angle; the feet reach back beyond its middle, so that it does not tip over. The device lies on both side plates, so it has to be wider than the stand.

**Fit test** – small pieces to cut first, see below.

**Cutting sheets** in the corner of the view shows the parts as they are laid out, **Pull apart** how they go together.
All settings that differ from the defaults are in the link of the page, so a design can be shared or bookmarked.

## Cutting

1. Measure the thickness of your material and enter it.
2. Cut the **fit test**. Push the tongue into the slots of the comb: the number at the slot that just holds it is the *Width of the cut*.
   Enter it; it stays set for all other designs. The corner shows whether the fingers are tight, the strip whether the corners bend without breaking.
3. Under *Laser bed*, enter the size of your sheets or of what your laser can reach.
4. Check in the laser software that the size of the sheet arrived in mm.

The files have one colour (SVG) or layer (DXF) per kind of work, to be done in this order:

| Work | SVG | DXF layer |
|---|---|---|
| Engrave | black, filled | `ENGRAVE` |
| Cut holes and the lines of bendable corners | blue | `CUT_INSIDE` |
| Cut the outlines | red | `CUT_OUTSIDE` |

The outside of the walls and of the lid is up. Plywood bends best if the grain of its outer layers runs along the cuts. The warning about
corners that may break is an estimate: it compares how much shorter the inner side gets with what the cuts can close.

Put the dividers together first, then set them on the floor and add the walls one by one. A drop of glue makes the joints permanent. Leave the
lid and removable dividers without glue; the strips for the sliding lid are glued to the side walls.

## Development

```sh
npm install
npm run dev      # local page
npm test         # puts all samples and random designs together in space; checks joints, sheets and files
npm run build    # static site in dist/
```

The page, form and 3D view come from [3d-generator](https://github.com/StefanRiese/3d-generator).

| File | Content |
|---|---|
| `src/shape.js` | flat shapes: rectangles put together, offset, rounding |
| `src/common.js`, `src/dividers.js`, `src/text.js` | fingers, bendable corners, patterns, lid, dividers, text |
| `src/box.js`, `src/round.js`, `src/drawer.js`, `src/stand.js`, `src/fit.js` | what can be made, with its settings |
| `src/sheet.js`, `src/files.js` | width of the cut, layout on sheets, SVG and DXF |
| `src/scene.js`, `src/main.js` | 3D view and page |
| `src/presets.js` | the samples |

A tag `vx.y.z` builds a release with the site as a zip, `index.html` at the top, ready for any web server
(`.github/workflows/release.yml`); `package.json` and `CHANGELOG.md` must have that version.

## Licenses

The code is under the [MIT License](LICENSE). The built site contains the font Roboto (SIL Open Font License, see
`public/licenses/`), and three.js, fflate and opentype.js (MIT).
