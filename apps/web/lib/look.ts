import { chain, contrast, FILTERS, type Look, lift, saturation, sepia, tint } from "./filters";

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

/** Made by staff, checked by apps/camera/booth/settings.py. */
export type CustomFilter = {
  id: string;
  name: string;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  red: number;
  green: number;
  blue: number;
  film: keyof typeof FILMS;
  dynamic_range: 100 | 200 | 400;
  chrome: keyof typeof CHROME;
  wb: keyof typeof WHITE_BALANCES;
  highlight: number;
  shadow: number;
  sharpness: number;
  noise: number;
  fade: number;
  vignette: number;
  grain: number;
};
/** `hidden` holds the ids of filters that are off, so a new filter is on. */
export type BoothLook = { brightness: number; filters: CustomFilter[]; hidden: string[] };

export const NEUTRAL: Omit<CustomFilter, "id" | "name"> = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  red: 0,
  green: 0,
  blue: 0,
  film: "as-shot",
  dynamic_range: 100,
  chrome: "off",
  wb: "auto",
  highlight: 0,
  shadow: 0,
  sharpness: 0,
  noise: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
};

export const isCustomId = (id: string) => /^custom-[0-9a-f]{8}$/.test(id);

export const isFilterId = (id: string) =>
  isCustomId(id) || FILTERS.some((known) => known.id === id);

/** 50 is one stop of light. The 2.2 is because photo values are not linear. */
const gain = (brightness: number) => {
  const k = 2 ** (brightness / 50 / 2.2);
  return tint(k, k, k);
};

/** White balance shift with Fujifilm's -9 to 9 scale. shortcut: 2% a step is an estimate, match it to camera JPEGs if recipes look off. */
const shift = (steps: number) => 1 + steps * 0.02;

export function toLook(filter: CustomFilter): Look {
  const warmth = filter.warmth / 500;
  const fade = filter.fade / 100;
  const keep = 1 - 0.25 * fade;
  const film = FILMS[filter.film];
  return {
    rows: chain(
      gain(filter.brightness),
      WHITE_BALANCES[filter.wb].rows,
      tint(shift(filter.red), shift(filter.green), shift(filter.blue)),
      film.rows,
      contrast(1 + filter.contrast / 170),
      saturation(1 + filter.saturation / 100),
      tint(1 + warmth, 1, 1 - warmth),
      tint(keep, keep, keep),
      lift(0.2 * fade, 0.2 * fade, 0.2 * fade),
    ),
    vignette: (filter.vignette / 100) * 0.6,
    grain: (filter.grain / 100) * 0.2,
    tone: {
      highlight: filter.highlight + film.highlight,
      shadow: filter.shadow + film.shadow,
      range: { 100: 0, 200: 0.5, 400: 1 }[filter.dynamic_range],
    },
    chrome: CHROME[filter.chrome].amount,
    sharpness: filter.sharpness,
    noise: filter.noise,
  };
}

/** The booth's brightness goes first, as if the photo itself had been brighter. */
export function withBrightness(look: Look, brightness: number): Look {
  return brightness ? { ...look, rows: chain(gain(brightness), [...look.rows]) } : look;
}

export function findFilter(id: string, custom: CustomFilter[]): Look & { name: string } {
  const mine = custom.find((filter) => filter.id === id);
  if (mine) return { name: mine.name, ...toLook(mine) };
  return FILTERS.find((filter) => filter.id === id) ?? FILTERS[0];
}

/** The original photo is always offered, whatever `hidden` says. */
export const guestFilters = ({ filters, hidden }: Pick<BoothLook, "filters" | "hidden">) =>
  [...FILTERS, ...filters].filter(({ id }) => id === "none" || !hidden.includes(id));

export function newFilter(existing: CustomFilter[]): CustomFilter {
  let number = 1;
  while (existing.some((filter) => filter.name === `Custom ${number}`)) number++;
  return { id: `custom-${crypto.randomUUID().slice(0, 8)}`, name: `Custom ${number}`, ...NEUTRAL };
}
