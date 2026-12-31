import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  BODY_FONTS,
  DEFAULT_THEME,
  FONTS,
  MODES,
  RADII,
  TEXT_SIZES,
} from "@/features/theme/constants/theme";
import { themeClasses, themeStyle } from "@/features/theme/lib/theme";
import { parseColor, QUICK_COLORS, textOn } from "@/lib/color";

test("the app and the camera service know the same theme settings", () => {
  const python = readFileSync("../camera/booth/settings.py", "utf8").match(
    /class Theme\([\s\S]*?\nclass /,
  )![0];
  const choices = (field: string) =>
    [
      ...python.match(new RegExp(`${field}: Literal\\[([\\s\\S]*?)\\]`))![1].matchAll(/"(.+?)"/g),
    ].map(([, id]) => id);
  expect(choices("mode")).toEqual(Object.keys(MODES));
  const fonts = readFileSync("../camera/booth/settings.py", "utf8").match(
    /HeadingFont = Literal\[([\s\S]*?)\]/,
  )![1];
  expect([...fonts.matchAll(/"(.+?)"/g)].map(([, id]) => id)).toEqual(Object.keys(FONTS));
  expect(choices("body_font")).toEqual(Object.keys(BODY_FONTS));
  expect(choices("radius")).toEqual(Object.keys(RADII));
  expect(choices("text_size")).toEqual(Object.keys(TEXT_SIZES));
});

test("every font exists", () => {
  const loaded = readFileSync("app/fonts.ts", "utf8");
  for (const id of Object.keys(FONTS)) expect(loaded).toContain(`"--font-${id}"`);
});

test("a theme becomes shadcn's tokens", () => {
  expect(
    themeStyle({ ...DEFAULT_THEME, heading_font: "lora", radius: "none", text_size: "large" }),
  ).toEqual({
    "--guest-heading": "var(--font-lora)",
    "--guest-body": "var(--font-inter)",
    "--radius": "0rem",
    "--guest-scale": "1.15",
  });
});

test("a picked color becomes the main color, the default one leaves the app's own", () => {
  const picked = { ...DEFAULT_THEME, color: "#ffcc00" };
  expect(themeStyle(picked)).toMatchObject({
    "--primary": "#ffcc00",
    "--primary-foreground": "#000000",
  });
  expect(themeClasses(picked)).toEqual(["dark", "theme-color"]);
  expect(themeStyle(DEFAULT_THEME)).not.toHaveProperty("--primary");
  expect(themeClasses(DEFAULT_THEME)).toEqual(["dark"]);
});

test("text on any color is readable", () => {
  const light = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const part = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return sum + weight * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
    }, 0);
  const steps = Array.from({ length: 18 }, (_, i) => (i * 15).toString(16).padStart(2, "0"));
  for (const r of steps)
    for (const g of steps)
      for (const b of steps) {
        const [low, high] = [light(`#${r}${g}${b}`), light(textOn(`#${r}${g}${b}`))].sort(
          (a, z) => a - z,
        );
        expect((high + 0.05) / (low + 0.05), `#${r}${g}${b}`).toBeGreaterThanOrEqual(4.5); // WCAG AA
      }
});

test("a typed color needs six digits", () => {
  expect(parseColor(" #C70036 ")).toBe("#c70036");
  expect(parseColor("c70036")).toBe("#c70036");
  for (const typed of ["", "#", "#fff", "#c7003", "#c700366", "#c7003g", "red"])
    expect(parseColor(typed)).toBeNull();
  for (const color of Object.values(QUICK_COLORS)) expect(parseColor(color)).toBe(color);
});
