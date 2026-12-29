import type { BODY_FONTS, FONTS, MODES, RADII, TEXT_SIZES } from "../constants/theme";

export type Theme = {
  /** "default" or #rrggbb */
  color: string;
  mode: keyof typeof MODES;
  heading_font: keyof typeof FONTS;
  body_font: keyof typeof BODY_FONTS;
  radius: keyof typeof RADII;
  text_size: keyof typeof TEXT_SIZES;
};
