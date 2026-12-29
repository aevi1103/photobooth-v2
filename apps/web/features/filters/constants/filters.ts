import { chain, contrast, lift, saturation, sepia, tint } from "../lib/color-matrix";

export const FILTERS = [
  { id: "none", name: "Original", rows: chain(), vignette: 0, grain: 0 },
  {
    id: "vivid",
    name: "Vivid",
    rows: chain(contrast(1.2), saturation(1.35), tint(0.97, 1, 1.06)),
    vignette: 0,
    grain: 0,
  },
  {
    id: "warm",
    name: "Warm",
    rows: chain(saturation(1.15), contrast(1.05), tint(1.08, 1.02, 0.9)),
    vignette: 0.1,
    grain: 0,
  },
  {
    id: "mono",
    name: "Mono",
    rows: chain(saturation(0), contrast(1.15)),
    vignette: 0.2,
    grain: 0,
  },
  {
    id: "vintage",
    name: "Vintage",
    rows: chain(sepia, contrast(0.9), lift(0.04, 0.02, 0)),
    vignette: 0.35,
    grain: 0,
  },
  {
    id: "polaroid",
    name: "Polaroid",
    // Faded blacks, softer contrast and a warm cast.
    rows: chain(contrast(0.85), saturation(0.85), tint(1.05, 1, 0.92), lift(0.06, 0.05, 0.04)),
    vignette: 0.15,
    grain: 0,
  },
  {
    id: "grain",
    name: "Grain",
    // Film-like: muted color, a little punch, and visible noise.
    rows: chain(saturation(0.8), contrast(1.1), tint(1.02, 1, 0.97)),
    vignette: 0.2,
    grain: 0.12,
  },
  {
    id: "cinematic",
    name: "Cinematic",
    // Teal-orange: the lift tints shadows teal, the tint warms highlights.
    rows: chain(contrast(1.15), saturation(0.9), tint(1.08, 1, 0.88), lift(-0.03, 0.01, 0.05)),
    vignette: 0.3,
    grain: 0.04,
  },
] as const;
