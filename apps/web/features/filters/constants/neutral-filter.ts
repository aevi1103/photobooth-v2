import type { CustomFilter } from "../types/look";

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
  glare: 0,
};
