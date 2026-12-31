import type { CHROME, FILMS, WHITE_BALANCES } from "../constants/film-simulations";

export type Look = {
  rows: readonly number[];
  vignette: number;
  grain: number;
  fineGrain?: boolean;
  /** Highlight and shadow in Fujifilm steps; range from 0 (DR100) to 1 (DR400). */
  tone?: { highlight: number; shadow: number; range: number };
  /** Color Chrome Effect, 0 to 1. */
  chrome?: number;
  /** Color Chrome FX Blue, 0 to 1. */
  chromeBlue?: number;
  /** Fujifilm steps, -4 to 4. */
  sharpness?: number;
  noise?: number;
  /** Fujifilm steps, -5 to 5. */
  clarity?: number;
  /** Orange light on the right, as from a disposable camera, 0 to 1. */
  glare?: number;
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
  chrome_blue: keyof typeof CHROME;
  wb: keyof typeof WHITE_BALANCES;
  highlight: number;
  shadow: number;
  sharpness: number;
  noise: number;
  clarity: number;
  fade: number;
  vignette: number;
  grain: number;
  grain_size: "small" | "large";
  glare: number;
};
/** `hidden` holds the ids of filters that are off, so a new filter is on. */
export type BoothLook = {
  brightness: number;
  filters: CustomFilter[];
  hidden: string[];
  default_filter: string;
};
