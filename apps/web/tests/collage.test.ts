import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_COLLAGE, DESIGNS, PAPER, STRIP } from "@/features/collage/constants/collage";
import { isCollage, shotCount, stripLayout, titleLines } from "@/features/collage/lib/collage";
import { photoWidth } from "@/features/collage/lib/frame";

test("the app and the camera service know the same designs", () => {
  const python = readFileSync("../camera/booth/settings.py", "utf8").match(
    /class Collage\([\s\S]*?\nclass /,
  )![0];
  const known = [...python.match(/design: Literal\[(.*?)\]/)![1].matchAll(/"(.+?)"/g)].map(
    ([, id]) => id,
  );
  expect(known).toEqual(Object.keys(DESIGNS));
});

test("every setting gives a strip that fits, with the photos apart and room for a title", () => {
  for (const design of Object.keys(DESIGNS) as (keyof typeof DESIGNS)[]) {
    for (const count of [2, 3, 4]) {
      for (let border = 0; border <= 8; border++) {
        for (const titled of [true, false]) {
          const name = `${design} ${count} ${border} ${titled}`;
          const { photos, title } = stripLayout(
            { ...DEFAULT_COLLAGE, design, photos: count, border },
            titled,
          );
          expect(photos, name).toHaveLength(count);
          const gap = (border * 600) / 25.4;
          for (const [i, photo] of photos.entries()) {
            expect(photo.x, name).toBeGreaterThanOrEqual(gap);
            expect(photo.x * 2 + photo.width, name).toBeCloseTo(STRIP); // in the middle
            expect(photo.y, name).toBeGreaterThanOrEqual(gap - 0.01);
            expect(photo.width / photo.height, name).toBeGreaterThanOrEqual(0.99); // little is cut off the sides
            expect(photo.width / photo.height, name).toBeLessThanOrEqual(1.51);
            if (i) expect(photo.y - photos[i - 1].y - photo.height, name).toBeCloseTo(gap);
          }
          const last = photos[count - 1];
          expect(last.y + last.height + gap, name).toBeLessThanOrEqual(PAPER.height + 0.01);
          if (titled) {
            expect(title!.y, name).toBeGreaterThanOrEqual(last.y + last.height);
            expect(title!.y + title!.height, name).toBeLessThanOrEqual(PAPER.height);
            expect(title!.height, name).toBeGreaterThan(200);
          } else expect(title, name).toBeNull();
        }
      }
    }
  }
});

test("a long title goes over several lines of similar length", () => {
  expect(titleLines("Ana & Ben", 1)).toEqual(["Ana & Ben"]);
  expect(titleLines("The wedding of Ana and Ben", 2)).toEqual(["The wedding", "of Ana and Ben"]);
  expect(titleLines("Party", 3)).toEqual(["Party"]);
});

test("a frame decides how many photos a guest takes, and one photo in it is still a collage", () => {
  const frame = { image: "", boxes: 6, photos: 6 };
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

test("a photo for a frame is opened just large enough for its shape", () => {
  const boxes = [{ x: 0, y: 0, width: 900, height: 1200 }];
  expect(photoWidth({ boxes }, "landscape")).toBe(1800);
  expect(photoWidth({ boxes }, "portrait")).toBe(900);
  const tall = [{ x: 0, y: 0, width: 600, height: 1200 }];
  expect(photoWidth({ boxes: tall }, "portrait-left")).toBe(800);
  const page = [{ x: 0, y: 0, width: 2400, height: 3600 }];
  expect(photoWidth({ boxes: page }, "landscape")).toBe(3600);
});
