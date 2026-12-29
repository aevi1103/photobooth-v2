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
export type Theme = { color: keyof typeof COLORS; mode: keyof typeof MODES };

export const themeClasses = ({ color, mode }: Theme) => [mode, `theme-${color}`];

export function applyTheme(theme: Theme) {
  const { classList } = document.documentElement;
  classList.remove(...[...classList].filter((name) => name in MODES || name.startsWith("theme-")));
  classList.add(...themeClasses(theme));
}
