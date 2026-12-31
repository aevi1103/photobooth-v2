import { CHROME, FILMS, WHITE_BALANCES } from "../constants/film-simulations";
import { FILTERS } from "../constants/filters";
import { NEUTRAL } from "../constants/neutral-filter";
import type { BoothLook, CustomFilter, Look } from "../types/look";
import { chain, contrast, lift, saturation, tint } from "./color-matrix";

export const isFilterId = (id: string) =>
  /^custom-[0-9a-f]{8}$/.test(id) || FILTERS.some((known) => known.id === id);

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
    fineGrain: filter.grain_size === "small",
    tone: {
      highlight: filter.highlight + film.highlight,
      shadow: filter.shadow + film.shadow,
      range: { 100: 0, 200: 0.5, 400: 1 }[filter.dynamic_range],
    },
    chrome: CHROME[filter.chrome].amount,
    chromeBlue: CHROME[filter.chrome_blue].amount,
    sharpness: filter.sharpness,
    noise: filter.noise,
    clarity: filter.clarity,
    glare: filter.glare / 100,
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

/** The original photo if the chosen filter was deleted or is off. */
export const defaultFilter = (look: Pick<BoothLook, "filters" | "hidden" | "default_filter">) =>
  guestFilters(look).some(({ id }) => id === look.default_filter) ? look.default_filter : "none";

export function newFilter(existing: CustomFilter[]): CustomFilter {
  let number = 1;
  while (existing.some((filter) => filter.name === `Custom ${number}`)) number++;
  return { id: `custom-${crypto.randomUUID().slice(0, 8)}`, name: `Custom ${number}`, ...NEUTRAL };
}
