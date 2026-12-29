/** The colors are in app/themes.css. */
export const COLORS = {
  default: "Default",
  red: "Red",
  rose: "Rose",
  pink: "Pink",
  violet: "Violet",
  blue: "Blue",
  teal: "Teal",
  emerald: "Emerald",
  amber: "Amber",
};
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

export type Theme = {
  color: keyof typeof COLORS;
  mode: keyof typeof MODES;
  heading_font: keyof typeof FONTS;
  body_font: keyof typeof BODY_FONTS;
  radius: keyof typeof RADII;
  text_size: keyof typeof TEXT_SIZES;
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

export const fontFamily = (font: keyof typeof FONTS) => `var(--font-${font})`;
export const themeClasses = ({ color, mode }: Pick<Theme, "color" | "mode">) => [mode, `theme-${color}`];

/** `--radius` acts everywhere, the others only inside `.guest`, see app/globals.css. */
export const themeStyle = (theme: Theme) => ({
  "--guest-heading": fontFamily(theme.heading_font),
  "--guest-body": fontFamily(theme.body_font),
  "--radius": `${RADII[theme.radius].rem}rem`,
  "--guest-scale": String(TEXT_SIZES[theme.text_size].scale),
});

export function applyTheme(theme: Theme) {
  const { classList, style } = document.documentElement;
  classList.remove(...[...classList].filter((name) => name in MODES || name.startsWith("theme-")));
  classList.add(...themeClasses(theme));
  for (const [token, value] of Object.entries(themeStyle(theme))) style.setProperty(token, value);
}
