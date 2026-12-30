import type { Collage } from "../types/collage";

/** Also in apps/camera/booth/settings.py. */
export const DESIGNS = {
  plain: "Plain",
  rounded: "Rounded photos",
  line: "Inner line",
  film: "Film strip",
};
export const DEFAULT_COLLAGE: Collage = {
  enabled: false,
  photos: 3,
  design: "plain",
  border: 3,
  color: "#ffffff",
  background: null,
  framed: false,
  frame: null,
};

/** A 4x6 inch print at 600 dots per inch, with the same 2x6 inch strip twice. It is cut down the middle. */
export const PAPER = { width: 2400, height: 3600 };
export const STRIP = PAPER.width / 2;

export const MAX_BOXES = 12;
