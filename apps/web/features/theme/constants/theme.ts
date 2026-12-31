import type { Theme } from "../types/theme";

/** `--primary` of app/globals.css, for the picker while the color is "default". */
export const DEFAULT_COLORS = { dark: "#fbfbf9", light: "#365e74" };
export const MODES = { dark: "Dark", light: "Light" };

/** Loaded by app/fonts.ts. */
export const FONTS = {
  figtree: "Figtree",
  inter: "Inter",
  montserrat: "Montserrat",
  poppins: "Poppins",
  nunito: "Nunito",
  oswald: "Oswald",
  "bebas-neue": "Bebas Neue",
  "playfair-display": "Playfair Display",
  lora: "Lora",
  "cormorant-garamond": "Cormorant Garamond",
  "dancing-script": "Dancing Script",
  "great-vibes": "Great Vibes",
  pacifico: "Pacifico",
  caveat: "Caveat",
};
/** The ones that stay readable as small text. */
export const BODY_FONTS = {
  figtree: FONTS.figtree,
  inter: FONTS.inter,
  montserrat: FONTS.montserrat,
  poppins: FONTS.poppins,
  nunito: FONTS.nunito,
  "playfair-display": FONTS["playfair-display"],
  lora: FONTS.lora,
};

export const RADII = {
  none: { name: "None", rem: 0 },
  small: { name: "Small", rem: 0.25 },
  medium: { name: "Medium", rem: 0.5 },
  large: { name: "Large", rem: 0.875 },
};
export const TEXT_SIZES = {
  small: { name: "Small", scale: 0.875 },
  medium: { name: "Medium", scale: 1 },
  large: { name: "Large", scale: 1.15 },
  "extra-large": { name: "Extra large", scale: 1.3 },
};

/** Also in apps/camera/booth/settings.py. */
export const DEFAULT_THEME: Theme = {
  color: "default",
  mode: "dark",
  heading_font: "figtree",
  body_font: "inter",
  radius: "medium",
  text_size: "medium",
};
