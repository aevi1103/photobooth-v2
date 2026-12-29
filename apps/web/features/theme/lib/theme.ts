import { textOn } from "@/lib/color";
import { type FONTS, MODES, RADII, TEXT_SIZES } from "../constants/theme";
import type { Theme } from "../types/theme";

export const fontFamily = (font: keyof typeof FONTS) => `var(--font-${font})`;
export const themeClasses = ({ color, mode }: Theme) =>
  color === "default" ? [mode] : [mode, "theme-color"];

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
