/** Quick choices next to the color picker, from the official shadcn/ui themes. */
export const COLORS = {
  Red: "#c10007",
  Rose: "#c70036",
  Pink: "#c6005c",
  Violet: "#7008e7",
  Blue: "#1447e6",
  Teal: "#00786f",
  Emerald: "#007a55",
  Amber: "#bb4d00",
};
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
  /** "default" or #rrggbb */
  color: string;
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
export const themeClasses = ({ color, mode }: Theme) =>
  color === "default" ? [mode] : [mode, "theme-color"];

/** A typed color as #rrggbb, or null. */
export const parseColor = (typed: string) => {
  const digits = /^#?([0-9a-f]{6})$/i.exec(typed.trim())?.[1];
  return digits ? `#${digits.toLowerCase()}` : null;
};

/** Black or white, whichever reads better on this color (WCAG contrast). */
export function textOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

/** The guest ones act only inside `.guest`, see app/globals.css. */
export const themeStyle = (theme: Theme) => ({
  ...(theme.color !== "default" && {
    "--primary": theme.color,
    "--primary-foreground": textOn(theme.color),
  }),
  "--guest-heading": fontFamily(theme.heading_font),
  "--guest-body": fontFamily(theme.body_font),
  "--radius": `${RADII[theme.radius].rem}rem`,
  "--guest-scale": String(TEXT_SIZES[theme.text_size].scale),
});

export function applyTheme(theme: Theme) {
  const { classList, style } = document.documentElement;
  classList.remove(...[...classList].filter((name) => name in MODES || name.startsWith("theme-")));
  classList.add(...themeClasses(theme));
  for (const token of ["--primary", "--primary-foreground"]) style.removeProperty(token); // "default" sets none
  for (const [token, value] of Object.entries(themeStyle(theme))) style.setProperty(token, value);
}
