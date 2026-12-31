import { QUICK_COLORS } from "@/lib/color";
import type { Collage } from "../types/collage";

/** Also in apps/camera/booth/settings.py. */
export const DESIGNS = {
  plain: "Plain",
  rounded: "Rounded photos",
  line: "Inner line",
  film: "Film strip",
  polaroid: "Polaroid",
};
export const DEFAULT_COLLAGE: Collage = {
  enabled: false,
  polaroid: false,
  polaroid_color: "#ffffff",
  photos: 3,
  full: false,
  columns: 0,
  design: "plain",
  border: 3,
  gap: 2,
  title: "",
  title_font: "theme",
  title_on_top: false,
  subtitle: "",
  subtitle_font: "caveat",
  text_size: 100,
  color: "#ffffff",
  background: null,
  framed: false,
  frame: null,
};

export const TEXT_SIZES = { min: 50, max: 150, step: 5, whole: true } as const;

export const FRAME_COLORS = { White: "#ffffff", Black: "#000000", ...QUICK_COLORS };

/** A 4x6 inch print at 600 dots per inch. Strips are the same 2x6 inch strip twice, cut down the middle. */
export const PAPER = { width: 2400, height: 3600 };
export const STRIP = PAPER.width / 2;

export const MAX_BOXES = 12;
export const MAX_PHOTOS = { strip: 4, full: 12 };
export const COLUMN_COUNTS = [1, 2, 3, 4];
