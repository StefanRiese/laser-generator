import { BOX_PARAMS, BOX_DEFAULTS, boxLayout } from "./box.js";
import { ROUND_PARAMS, ROUND_DEFAULTS, roundLayout } from "./round.js";
import { DRAWER_PARAMS, DRAWER_DEFAULTS, drawerLayout } from "./drawer.js";
import { FIT_PARAMS, FIT_DEFAULTS, fitLayout } from "./fit.js";
import { BOX_PRESETS, ROUND_PRESETS, DRAWER_PRESETS } from "./presets.js";

/** What can be made. layout(P) → { parts, warnings, outside?, inside?, cells?, smallest? } */
export const KINDS = {
  box: { label: "Box", params: BOX_PARAMS, defaults: BOX_DEFAULTS, presets: BOX_PRESETS, layout: boxLayout },
  round: { label: "Rounded box", params: ROUND_PARAMS, defaults: ROUND_DEFAULTS, presets: ROUND_PRESETS, layout: roundLayout },
  drawer: { label: "Dividers", params: DRAWER_PARAMS, defaults: DRAWER_DEFAULTS, presets: DRAWER_PRESETS, layout: drawerLayout },
  fit: { label: "Fit test", params: FIT_PARAMS, defaults: FIT_DEFAULTS, presets: [], layout: fitLayout },
};
