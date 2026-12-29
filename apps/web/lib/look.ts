import { chain, contrast, FILTERS, lift, type Look, saturation, tint } from "./filters";

/** Made by staff. Sliders run from -100 to 100; fade, vignette and grain from 0; red, green and blue from -9 to 9. */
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
  fade: number;
  vignette: number;
  grain: number;
};
export type BoothLook = { brightness: number; filters: CustomFilter[] };

export const NEUTRAL = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  red: 0,
  green: 0,
  blue: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
};

export const isCustomId = (id: string) => /^custom-[0-9a-f]{8}$/.test(id);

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
  return {
    rows: chain(
      gain(filter.brightness),
      tint(shift(filter.red), shift(filter.green), shift(filter.blue)),
      contrast(1 + filter.contrast / 170),
      saturation(1 + filter.saturation / 100),
      tint(1 + warmth, 1, 1 - warmth),
      tint(keep, keep, keep),
      lift(0.2 * fade, 0.2 * fade, 0.2 * fade),
    ),
    vignette: (filter.vignette / 100) * 0.6,
    grain: (filter.grain / 100) * 0.2,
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

export function newFilter(existing: CustomFilter[]): CustomFilter {
  let number = 1;
  while (existing.some((filter) => filter.name === `Custom ${number}`)) number++;
  return { id: `custom-${crypto.randomUUID().slice(0, 8)}`, name: `Custom ${number}`, ...NEUTRAL };
}
