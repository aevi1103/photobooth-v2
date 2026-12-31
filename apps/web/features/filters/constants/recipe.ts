import type { SliderSetting } from "../types/slider-setting";

/** Names as printed in Fujifilm recipes. */
export const WHITE_BALANCE_SLIDERS: SliderSetting[] = [
  { key: "red", name: "WB Red", min: -9, max: 9, step: 1, whole: true },
  { key: "blue", name: "WB Blue", min: -9, max: 9, step: 1, whole: true },
  { key: "green", name: "WB Green", min: -9, max: 9, step: 1, whole: true },
  { key: "warmth", name: "Warmth", min: -100, max: 100, step: 5, whole: true },
];

export const TONE_SLIDERS: SliderSetting[] = [
  { key: "brightness", name: "Exposure Compensation", min: -2, max: 2, step: 0.1, scale: 50 },
  { key: "highlight", name: "Highlight", min: -2, max: 4, step: 1, whole: true },
  { key: "shadow", name: "Shadow", min: -2, max: 4, step: 1, whole: true },
  { key: "contrast", name: "Contrast", min: -100, max: 100, step: 5, whole: true },
  { key: "fade", name: "Fade", min: 0, max: 100, step: 5, whole: true },
];

/** Goes further than Fujifilm's 4. */
export const COLOR_SLIDERS: SliderSetting[] = [
  { key: "saturation", name: "Color", min: -10, max: 10, step: 0.5, scale: 10 },
];

export const DETAIL_SLIDERS: SliderSetting[] = [
  { key: "sharpness", name: "Sharpness", min: -4, max: 4, step: 1, whole: true },
  { key: "noise", name: "Noise Reduction/ High ISO NR", min: -4, max: 4, step: 1, whole: true },
  { key: "clarity", name: "Clarity", min: -5, max: 5, step: 1, whole: true },
];

export const EFFECT_SLIDERS: SliderSetting[] = [
  { key: "grain", name: "Grain amount", min: 0, max: 100, step: 5, whole: true },
  { key: "vignette", name: "Dark edges", min: 0, max: 100, step: 5, whole: true },
  { key: "glare", name: "Glare", min: 0, max: 100, step: 5, whole: true },
];

export const RANGE_NAMES: Record<string, string> = { 100: "DR100", 200: "DR200", 400: "DR400" };
export const GRAIN_NAMES: Record<string, string> = { 0: "Off", 20: "Weak", 40: "Strong" };
export const GRAIN_SIZE_NAMES = { small: "Small", large: "Large" };
