import { expect, test } from "vitest";
import { FILMS } from "@/features/filters/constants/film-simulations";
import { FILTERS } from "@/features/filters/constants/filters";
import { NEUTRAL } from "@/features/filters/constants/neutral-filter";
import {
  defaultFilter,
  findFilter,
  guestFilters,
  newFilter,
  toLook,
  withBrightness,
} from "@/features/filters/lib/look";
import type { CustomFilter } from "@/features/filters/types/look";

/** What the shader does to one colour, without the vignette and grain. */
const apply = (rows: readonly number[], rgb: number[]) =>
  [0, 1, 2].map((r) =>
    rgb.reduce((sum, value, c) => sum + rows[r * 4 + c] * value, rows[r * 4 + 3]),
  );
const skin = [0.8, 0.5, 0.4];
const custom = (change: Partial<CustomFilter>) =>
  apply(toLook({ id: "custom-00000000", name: "Test", ...NEUTRAL, ...change }).rows, skin);
const mean = (rgb: number[]) => (rgb[0] + rgb[1] + rgb[2]) / 3;
const spread = (rgb: number[]) => Math.max(...rgb) - Math.min(...rgb);

test("guests get only the filters that are on, and always the original", () => {
  const party = { ...newFilter([]), name: "Party" };
  const names = (hidden: string[]) =>
    guestFilters({ filters: [party], hidden }).map(({ name }) => name);
  expect(names([])).toEqual([...FILTERS.map(({ name }) => name), "Party"]);
  expect(names(["vivid", "warm", party.id])).toEqual([
    "Original",
    "Mono",
    "Vintage",
    "Polaroid",
    "Grain",
    "Cinematic",
  ]);
  expect(names([...FILTERS.map(({ id }) => id), party.id])).toEqual(["Original"]);
});

test("a neutral custom filter changes nothing", () => {
  for (const [i, value] of custom({}).entries()) expect(value).toBeCloseTo(skin[i]);
  expect(toLook(newFilter([]))).toMatchObject({ vignette: 0, grain: 0, glare: 0 });
});

test("each slider does what its name says", () => {
  expect(mean(custom({ brightness: 50 }))).toBeGreaterThan(mean(skin));
  expect(mean(custom({ brightness: -50 }))).toBeLessThan(mean(skin));
  expect(spread(custom({ contrast: 50 }))).toBeGreaterThan(spread(skin));
  expect(spread(custom({ saturation: -100 }))).toBeCloseTo(0);
  const warm = custom({ warmth: 100 });
  expect(warm[0]).toBeGreaterThan(skin[0]);
  expect(warm[2]).toBeLessThan(skin[2]);
  const black = apply(toLook({ ...newFilter([]), fade: 100 }).rows, [0, 0, 0]);
  expect(mean(black)).toBeGreaterThan(0.1);
  expect(toLook({ ...newFilter([]), vignette: 100, grain: 100, glare: 100 })).toMatchObject({
    vignette: 0.6,
    grain: 0.2,
    glare: 1,
  });
});

test("Color Chrome FX Blue, Clarity and Grain Size reach the photo, and are off in a new filter", () => {
  expect(toLook(newFilter([]))).toMatchObject({ chromeBlue: 0, clarity: 0, fineGrain: false });
  expect(
    toLook({ ...newFilter([]), chrome_blue: "strong", clarity: -5, grain_size: "small" }),
  ).toMatchObject({ chrome: 0, chromeBlue: 1, clarity: -5, fineGrain: true });
});

test("white balance shifts one color at a time, like a Fujifilm recipe", () => {
  const recipe = custom({ red: 9, blue: -9 });
  expect(recipe[0] / skin[0]).toBeCloseTo(1.18);
  expect(recipe[1]).toBeCloseTo(skin[1]);
  expect(recipe[2] / skin[2]).toBeCloseTo(0.82);
  expect(custom({ green: -5 })[1] / skin[1]).toBeCloseTo(0.9);
  expect(spread(custom({ red: 9, saturation: -100 }))).toBeCloseTo(0); // black and white stays neutral
});

test("Shade warms the photo and Incandescent cools it", () => {
  const warmth = ([r, , b]: number[]) => r / b;
  expect(warmth(custom({ wb: "shade" }))).toBeGreaterThan(warmth(skin));
  expect(warmth(custom({ wb: "incandescent" }))).toBeLessThan(warmth(skin));
});

test("every film simulation is its own look and keeps gray gray, except Sepia", () => {
  const looks = Object.keys(FILMS).map((film) =>
    custom({ film: film as CustomFilter["film"] })
      .map((v) => v.toFixed(3))
      .join(),
  );
  expect(new Set(looks).size).toBe(looks.length);
  for (const film of Object.keys(FILMS) as CustomFilter["film"][]) {
    const gray = apply(toLook({ ...newFilter([]), film }).rows, [0.5, 0.5, 0.5]);
    if (film !== "sepia") expect(spread(gray), film).toBeLessThan(0.03);
  }
  expect(spread(custom({ film: "acros" }))).toBeCloseTo(0);
  expect(spread(custom({ film: "classic-chrome" }))).toBeLessThan(spread(skin));
  expect(spread(custom({ film: "velvia" }))).toBeGreaterThan(spread(skin));
});

test("the tone settings of the film and the recipe add up", () => {
  const { tone } = toLook({
    ...newFilter([]),
    film: "classic-chrome",
    highlight: -2,
    shadow: 1,
    dynamic_range: 400,
  });
  expect(tone).toEqual({ highlight: -2, shadow: 1 + FILMS["classic-chrome"].shadow, range: 1 });
});

test("photo brightness works with every filter, and 0 leaves it alone", () => {
  for (const filter of FILTERS) {
    expect(withBrightness(filter, 0)).toBe(filter);
    expect(mean(apply(withBrightness(filter, 40).rows, skin))).toBeGreaterThan(
      mean(apply(filter.rows, skin)),
    );
  }
});

test("new filters get an unused name and id", () => {
  const first = newFilter([]);
  const second = newFilter([first]);
  expect([first.name, second.name]).toEqual(["Custom 1", "Custom 2"]);
  expect(first.id).toMatch(/^custom-[0-9a-f]{8}$/);
  expect(newFilter([second]).name).toBe("Custom 1");
});

test("a filter deleted while a guest chooses falls back to Original", () => {
  const mine = { ...newFilter([]), name: "Mine" };
  expect(findFilter(mine.id, [mine]).name).toBe("Mine");
  expect(findFilter("mono", [mine]).name).toBe("Mono");
  expect(findFilter(mine.id, []).name).toBe("Original");
});

test("a color filter on black and white film changes how bright each color is", () => {
  for (const film of ["acros", "monochrome"] as const) {
    const [plain, yellow, red, green] = ["", "-ye", "-r", "-g"].map((filter) =>
      mean(custom({ film: `${film}${filter}` as CustomFilter["film"] })),
    );
    expect(red).toBeGreaterThan(yellow); // skin is mostly red
    expect(yellow).toBeGreaterThan(plain);
    expect(green).toBeLessThan(plain);
    expect(spread(custom({ film: `${film}-r` }))).toBeCloseTo(0);
  }
});

test("guests start with the default filter, or the original if they cannot pick it", () => {
  const start = (default_filter: string, hidden: string[] = []) =>
    defaultFilter({ filters: [], hidden, default_filter });
  expect(start("mono")).toBe("mono");
  expect(start("mono", ["mono"])).toBe("none");
  expect(start("custom-0a1b2c3d")).toBe("none");
});
