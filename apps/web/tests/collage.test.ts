import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_COLLAGE, DESIGNS, PAPER, STRIP } from "@/features/collage/constants/collage";
import { fitText, isCollage, printOf, shotCount, titleLines } from "@/features/collage/lib/collage";
import { paperOf, photoWidth } from "@/features/collage/lib/frame";
import { collageLayout, photoIn, suggestedColumns } from "@/features/collage/lib/layout";
import { collageTexts } from "@/features/collage/lib/texts";
import type { Collage, Texts } from "@/features/collage/types/collage";
import { cameraFor } from "@/lib/orientation";

test("the app and the camera service know the same designs", () => {
  const python = readFileSync("../camera/booth/settings.py", "utf8").match(
    /class Collage\([\s\S]*?\nclass /,
  )![0];
  const known = [...python.match(/design: Literal\[(.*?)\]/)![1].matchAll(/"(.+?)"/g)].map(
    ([, id]) => id,
  );
  expect(known).toEqual(Object.keys(DESIGNS));
});

const line = { text: "Ana & Ben", font: "inter", largest: 220, scale: 1 } as const;
const NO_TEXT: Texts = { above: [], below: [] };
const TITLE: Texts = { above: [], below: [line] };
const TEXTS: Record<string, Texts> = {
  none: NO_TEXT,
  title: TITLE,
  both: { above: [], below: [line, line] },
  apart: { above: [line], below: [line] },
  top: { above: [line], below: [] },
};
const mm = (length: number) => (length * 600) / 25.4;

test("every setting gives a strip that fits, with the photos apart and room for the texts", () => {
  for (const design of Object.keys(DESIGNS) as (keyof typeof DESIGNS)[]) {
    for (const count of [2, 3, 4]) {
      for (let border = 0; border <= 8; border++) {
        for (const gap of [0, 2, 8]) {
          for (const [kind, texts] of Object.entries(TEXTS)) {
            const name = `${design} ${count} ${border} ${gap} ${kind}`;
            const collage = { ...DEFAULT_COLLAGE, design, photos: count, border, gap };
            const { photos, above, below } = collageLayout(collage, texts, "landscape");
            expect(photos, name).toHaveLength(count);
            for (const [i, photo] of photos.entries()) {
              expect(photo.x, name).toBeGreaterThan(mm(border) - 0.01);
              expect(photo.x * 2 + photo.width, name).toBeCloseTo(STRIP); // in the middle
              const shown = photoIn(design, photo);
              expect(shown.width / shown.height, name).toBeGreaterThanOrEqual(0.99); // little is cut off the sides
              expect(shown.width / shown.height, name).toBeLessThanOrEqual(1.51);
              if (i) expect(photo.y - photos[i - 1].y - photo.height, name).toBeCloseTo(mm(gap));
            }
            const last = photos[count - 1];
            const end = last.y + last.height;
            expect(photos[0].y, name).toBeGreaterThan(mm(border) - 0.01);
            expect(end, name).toBeLessThan(PAPER.height - mm(border) + 0.01);
            expect(Boolean(above), name).toBe(texts.above.length > 0);
            expect(Boolean(below), name).toBe(texts.below.length > 0);
            if (above) {
              expect(above.height, name).toBeGreaterThan(200);
              expect(above.y + above.height, name).toBeLessThan(photos[0].y + 0.01);
            }
            if (below) {
              expect(below.height, name).toBeGreaterThan(200 * texts.below.length);
              expect(below.y, name).toBeGreaterThan(end - 0.01);
              expect(below.y + below.height, name).toBeLessThan(PAPER.height + 0.01);
            }
          }
        }
      }
    }
  }
});

test("four photos fill the width of a strip above a title and a subtitle", () => {
  const { photos } = collageLayout({ ...DEFAULT_COLLAGE, photos: 4 }, TEXTS.both, "landscape");
  expect(photos[0].x).toBeCloseTo(mm(3));
  expect(photos[0].width / photos[0].height).toBeCloseTo(3 / 2);
});

const FULL: Collage = { ...DEFAULT_COLLAGE, enabled: true, full: true };
const DESIGN_IDS = Object.keys(DESIGNS) as Collage["design"][];
const COUNTS = Array.from({ length: 11 }, (_, i) => i + 2);

test.each(["landscape", "portrait"] as const)("every full %s print fits", (orientation) => {
  const [narrowest, widest] = orientation === "landscape" ? [1, 3 / 2] : [2 / 3, 1];
  for (const design of DESIGN_IDS) {
    for (const count of COUNTS) {
      for (const columns of [0, 1, 2, 3, 4]) {
        for (const border of [0, 3, 8]) {
          for (const [kind, texts] of Object.entries(TEXTS)) {
            const name = `${design} ${count} ${columns} ${border} ${kind}`;
            const edge = mm(border);
            const gap = mm(DEFAULT_COLLAGE.gap);
            const collage = { ...FULL, design, photos: count, columns, border };
            const { width, photos, above, below } = collageLayout(collage, texts, orientation);
            expect(width, name).toBe(PAPER.width);
            expect(photos, name).toHaveLength(count);
            for (const [i, box] of photos.entries()) {
              expect(box.width, name).toBeGreaterThan(0);
              const shown = photoIn(design, box);
              expect(shown.width / shown.height, name).toBeGreaterThan(narrowest - 0.01);
              expect(shown.width / shown.height, name).toBeLessThan(widest + 0.01);
              expect(box.x, name).toBeGreaterThan(edge - 0.01);
              expect(box.x + box.width, name).toBeLessThan(PAPER.width - edge + 0.01);
              const top = above ? above.y + above.height + gap : edge;
              const bottom = below ? below.y - gap : PAPER.height - edge;
              expect(box.y, name).toBeGreaterThan(top - 0.01);
              expect(box.y + box.height, name).toBeLessThan(bottom + 0.01);
              for (const other of photos.slice(0, i)) {
                const beside = other.x + other.width + gap <= box.x + 0.01;
                const above = other.y + other.height + gap <= box.y + 0.01;
                expect(beside || above, name).toBe(true);
              }
            }
            if (above) expect(above.height, name).toBeGreaterThan(200);
            if (below) expect(below.height, name).toBeGreaterThan(200 * texts.below.length);
          }
        }
      }
    }
  }
});

test("a polaroid has a wider edge below the photo", () => {
  const card = { x: 100, y: 200, width: 1000, height: 1000 };
  expect(photoIn("polaroid", card)).toEqual({ x: 150, y: 250, width: 900, height: 800 });
  expect(photoIn("plain", card)).toEqual(card);
});

test("the last row of a full print is in the middle", () => {
  const { photos } = collageLayout({ ...FULL, photos: 5, columns: 2 }, TITLE, "landscape");
  expect(photos[4].x + photos[4].width / 2).toBeCloseTo(PAPER.width / 2);
});

test("the suggested columns follow the number of photos and the camera", () => {
  const suggested = (orientation: "landscape" | "portrait") =>
    COUNTS.map((photos) => suggestedColumns({ ...FULL, photos }, TITLE, orientation));
  expect(suggested("landscape")).toEqual([1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3]);
  expect(suggested("portrait")).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4]);
});

test("a long title goes over several lines of similar length", () => {
  expect(titleLines("Ana & Ben", 1)).toEqual(["Ana & Ben"]);
  expect(titleLines("The wedding of Ana and Ben", 2)).toEqual(["The wedding", "of Ana and Ben"]);
  expect(titleLines("Party", 3)).toEqual(["Party"]);
});

test("the text size changes a text, also one that was shrunk to fit, and it stays in its box", () => {
  const widthOf = (text: string) => text.length / 2;
  const sizeOf = (scale: number, box: { width: number; height: number }) =>
    fitText({ ...line, scale }, box, widthOf).size;
  const roomy = { width: 3000, height: 1000 };
  expect([0.5, 1, 1.5].map((scale) => sizeOf(scale, roomy))).toEqual([110, 220, 330]);
  const small = { width: 3000, height: 200 };
  expect(sizeOf(1, small)).toBeCloseTo(144);
  expect(sizeOf(0.5, small)).toBeCloseTo(72);
  expect(sizeOf(1.5, small)).toBeCloseTo(144);
});

test("larger text gets more room, and the photos always keep some", () => {
  const strip = { ...DEFAULT_COLLAGE, photos: 4 };
  const roomFor = (text_size: number) =>
    collageLayout({ ...strip, text_size }, TEXTS.both, "landscape").below!.height;
  expect(roomFor(50)).toBe(roomFor(100));
  expect(roomFor(150)).toBeGreaterThan(roomFor(100) * 1.4);
  const tight = { ...FULL, photos: 12, columns: 1, border: 8, gap: 8, text_size: 150 };
  const { photos, above, below } = collageLayout(tight, TEXTS.apart, "landscape");
  expect(photos[0].height).toBeGreaterThan(0);
  expect(above!.y + above!.height).toBeLessThan(photos[0].y);
  expect(below!.y).toBeGreaterThan(photos[11].y + photos[11].height);
});

test("a frame decides how many photos a guest takes, and one photo in it is still a collage", () => {
  const frame = { image: "", boxes: 6, photos: 6, orientation: "auto" } as const;
  const collage = { ...DEFAULT_COLLAGE, enabled: true };
  const framed = { ...collage, framed: true, frame };
  expect(shotCount(DEFAULT_COLLAGE)).toBe(1);
  expect(shotCount({ ...framed, enabled: false })).toBe(1);
  expect(shotCount({ ...framed, framed: false })).toBe(3);
  expect(shotCount(framed)).toBe(6);
  expect(shotCount({ ...framed, frame: null })).toBe(1);
  expect(isCollage(["a"], DEFAULT_COLLAGE)).toBe(false);
  expect(isCollage(["a"], { ...framed, frame: null })).toBe(false);
  expect(isCollage(["a"], { ...framed, frame: { ...frame, photos: 1 } })).toBe(true);
  expect(isCollage(["a", "b"], collage)).toBe(true);
});

test("one photo can be printed as a polaroid", () => {
  const polaroid = { ...DEFAULT_COLLAGE, polaroid: true };
  expect(shotCount(polaroid)).toBe(1);
  expect(isCollage(["a"], polaroid)).toBe(true);
  expect(shotCount({ ...polaroid, enabled: true })).toBe(3);
  expect(printOf({ ...polaroid, enabled: true }).photos).toBe(3);
});

test.each(["landscape", "portrait", "portrait-left"] as const)(
  "a polaroid is the whole print, with an upright photo from a %s camera",
  (orientation) => {
    const collage = printOf({
      ...DEFAULT_COLLAGE,
      polaroid: true,
      color: "#000000",
      background: "x",
    });
    expect(collage).toMatchObject({ color: "#ffffff", background: null });
    const { width, photos, below } = collageLayout(collage, TITLE, orientation);
    expect(width).toBe(PAPER.width);
    expect(photos).toHaveLength(1);
    const [{ x, y, ...photo }] = photos;
    expect(photo.width / photo.height).toBeCloseTo(3 / 4);
    expect(x * 2 + photo.width).toBeCloseTo(PAPER.width);
    expect(y).toBeGreaterThan(x);
    expect(below!.height).toBeGreaterThan(2 * y);
    expect(below!.y).toBeCloseTo(y + photo.height);
    expect(below!.y + below!.height).toBeCloseTo(PAPER.height);
  },
);

test("the title is that of the event until staff write one, below the photos or on top", () => {
  const collage: Collage = { ...DEFAULT_COLLAGE, enabled: true };
  const words = (part: Partial<Collage>, event = "Ana & Ben") => {
    const { above, below } = collageTexts({ ...collage, ...part }, event, "lora");
    return [above, below].map((lines) => lines.map(({ text, font }) => `${text}/${font}`));
  };
  expect(words({})).toEqual([[], ["Ana & Ben/lora"]]);
  expect(words({}, "")).toEqual([[], []]);
  const both = { title: "Karla", subtitle: "Hello", title_font: "great-vibes" } as const;
  expect(words(both)).toEqual([[], ["Karla/great-vibes", "Hello/caveat"]]);
  expect(words({ ...both, title_on_top: true })).toEqual([["Karla/great-vibes"], ["Hello/caveat"]]);
  const polaroid = { enabled: false, polaroid: true, title_on_top: true };
  expect(words({ ...both, ...polaroid })).toEqual([[], ["Hello/caveat"]]);
  expect(words(polaroid)).toEqual([[], ["Ana & Ben/caveat"]]);
});

test("a photo for a frame is opened just large enough for its shape", () => {
  const boxes = [{ x: 0, y: 0, width: 900, height: 1200 }];
  expect(photoWidth({ boxes }, "landscape")).toBe(1800);
  expect(photoWidth({ boxes }, "portrait")).toBe(900);
  const tall = [{ x: 0, y: 0, width: 600, height: 1200 }];
  expect(photoWidth({ boxes: tall }, "portrait-left")).toBe(800);
  const page = [{ x: 0, y: 0, width: 2400, height: 3600 }];
  expect(photoWidth({ boxes: page }, "landscape")).toBe(3600);
});

test("the paper of a frame follows its picture, unless staff pick another", () => {
  const turned = { width: PAPER.height, height: PAPER.width };
  const [wide, tall, square] = [
    { width: 1800, height: 1200 },
    { width: 1200, height: 1800 },
    { width: 900, height: 900 },
  ];
  expect(paperOf("auto", wide)).toEqual(turned);
  expect(paperOf("auto", tall)).toEqual(PAPER);
  expect(paperOf("auto", square)).toEqual(PAPER);
  expect(paperOf("portrait", wide)).toEqual(PAPER);
  expect(paperOf("landscape", tall)).toEqual(turned);
});

test("the camera follows the page, and an upright one keeps its mount", () => {
  expect(cameraFor(true, "portrait-left")).toBe("landscape");
  expect(cameraFor(false, "landscape")).toBe("portrait");
  expect(cameraFor(false, "portrait-right")).toBe("portrait-right");
});
