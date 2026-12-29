import { chain, contrast, saturation, sepia, tint } from "../lib/color-matrix";

/** Blue leans to cyan and red loses some green, for Classic Chrome. Each row adds up to 1, so gray stays gray. */
const chromeColors = [1.04, -0.02, -0.02, 0, 0, 0.94, 0.06, 0, 0, 0.06, 0.94, 0];

/** Black and white as seen through a colored filter: how much red, green and blue count. */
const mono = (...weights: [number, number, number]) => [0, 1, 2].flatMap(() => [...weights, 0]);
const YELLOW = mono(0.32, 0.64, 0.04);
const RED = mono(0.6, 0.35, 0.05);
const GREEN = mono(0.1, 0.84, 0.06);

/**
 * The X-T3's film simulations. shortcut: estimates by eye, not Fujifilm's own tables;
 * replace the rows with values measured from camera JPEGs if a film looks wrong.
 */
export const FILMS = {
  "as-shot": { name: "Provia/Standard", rows: chain(), highlight: 0, shadow: 0 },
  velvia: {
    name: "Velvia/Vivid",
    rows: chain(saturation(1.4), contrast(1.08)),
    highlight: 0,
    shadow: 1,
  },
  astia: {
    name: "Astia/Soft",
    rows: chain(saturation(1.12), tint(1.01, 1, 1)),
    highlight: -1,
    shadow: 0,
  },
  "classic-chrome": {
    name: "Classic Chrome",
    rows: chain(saturation(0.75), chromeColors),
    highlight: 0,
    shadow: 1,
  },
  "pro-neg-hi": {
    name: "PRO Neg. Hi",
    rows: chain(saturation(0.9), contrast(1.04)),
    highlight: 0,
    shadow: 0,
  },
  "pro-neg-std": {
    name: "PRO Neg. Std",
    rows: chain(saturation(0.85), contrast(0.96)),
    highlight: -1,
    shadow: -1,
  },
  eterna: {
    name: "Eterna/Cinema",
    rows: chain(saturation(0.7), contrast(0.88)),
    highlight: -1,
    shadow: -1,
  },
  acros: { name: "Acros", rows: chain(saturation(0), contrast(1.06)), highlight: 0, shadow: 1 },
  "acros-ye": { name: "Acros+Ye", rows: chain(YELLOW, contrast(1.06)), highlight: 0, shadow: 1 },
  "acros-r": { name: "Acros+R", rows: chain(RED, contrast(1.06)), highlight: 0, shadow: 1 },
  "acros-g": { name: "Acros+G", rows: chain(GREEN, contrast(1.06)), highlight: 0, shadow: 1 },
  monochrome: { name: "Monochrome", rows: chain(saturation(0)), highlight: 0, shadow: 0 },
  "monochrome-ye": { name: "Monochrome+Ye", rows: YELLOW, highlight: 0, shadow: 0 },
  "monochrome-r": { name: "Monochrome+R", rows: RED, highlight: 0, shadow: 0 },
  "monochrome-g": { name: "Monochrome+G", rows: GREEN, highlight: 0, shadow: 0 },
  sepia: { name: "Sepia", rows: sepia, highlight: 0, shadow: 0 },
};

/** Compared with the camera's automatic white balance under flash, which is close to daylight. Also estimates. */
export const WHITE_BALANCES = {
  auto: { name: "Auto", rows: chain() },
  daylight: { name: "Daylight", rows: tint(1.02, 1, 0.97) },
  shade: { name: "Shade", rows: tint(1.1, 1, 0.82) },
  incandescent: { name: "Incandescent", rows: tint(0.78, 1, 1.3) },
};

export const CHROME = {
  off: { name: "Off", amount: 0 },
  weak: { name: "Weak", amount: 0.5 },
  strong: { name: "Strong", amount: 1 },
};
