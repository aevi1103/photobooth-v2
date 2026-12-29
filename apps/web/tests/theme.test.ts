import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { COLORS } from "@/lib/theme";

test("the page, its colors and the camera service know the same themes", () => {
  const ids = Object.keys(COLORS);
  const python = readFileSync("../camera/booth/settings.py", "utf8").match(/color: Literal\[(.*?)\]/)![1];
  expect(python.split(", ").map((id) => id.slice(1, -1))).toEqual(ids);
  const css = readFileSync("app/themes.css", "utf8");
  for (const id of ids.filter((id) => id !== "default")) {
    expect(css).toContain(`.theme-${id} {`);
    expect(css).toContain(`.theme-${id}.dark {`);
  }
});
