import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BODY_FONTS, COLORS, FONTS, MODES, RADII, TEXT_SIZES, themeStyle, DEFAULT_THEME } from "@/lib/theme";

test("the app and the camera service know the same theme settings", () => {
  const python = readFileSync("../camera/booth/settings.py", "utf8").match(/class Theme\([\s\S]*?\nclass /)![0];
  const choices = (field: string) =>
    [...python.match(new RegExp(`${field}: Literal\\[([\\s\\S]*?)\\]`))![1].matchAll(/"(.+?)"/g)].map(([, id]) => id);
  expect(choices("color")).toEqual(Object.keys(COLORS));
  expect(choices("mode")).toEqual(Object.keys(MODES));
  expect(choices("heading_font")).toEqual(Object.keys(FONTS));
  expect(choices("body_font")).toEqual(Object.keys(BODY_FONTS));
  expect(choices("radius")).toEqual(Object.keys(RADII));
  expect(choices("text_size")).toEqual(Object.keys(TEXT_SIZES));
});

test("every color and font exists", () => {
  const css = readFileSync("app/themes.css", "utf8");
  for (const id of Object.keys(COLORS).filter((id) => id !== "default")) {
    expect(css).toContain(`.theme-${id} {`);
    expect(css).toContain(`.theme-${id}.dark {`);
  }
  const loaded = readFileSync("app/fonts.ts", "utf8");
  for (const id of Object.keys(FONTS)) expect(loaded).toContain(`"--font-${id}"`);
});

test("a theme becomes shadcn's tokens", () => {
  expect(themeStyle({ ...DEFAULT_THEME, heading_font: "lora", radius: "none", text_size: "large" })).toEqual({
    "--guest-heading": "var(--font-lora)",
    "--guest-body": "var(--font-inter)",
    "--radius": "0rem",
    "--guest-scale": "1.15",
  });
});
