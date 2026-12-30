import { expect, test } from "vitest";
import { findBoxes } from "@/features/collage/lib/frame-boxes";

function boxesOf(...rows: string[]) {
  const open = Uint8Array.from(rows.join(""), (pixel) => Number(pixel === "o"));
  return findBoxes(open, rows[0].length, rows.length);
}
const places = (boxes: ReturnType<typeof boxesOf>) => boxes.map(({ x, y }) => [x, y]);

test("the left column comes first, each from top to bottom, also when it is not straight", () => {
  const boxes = boxesOf(
    "..............",
    "..ooo....ooo..",
    "..ooo....ooo..",
    "..............",
    ".ooo......ooo.",
    ".ooo......ooo.",
    "..............",
  );
  expect(places(boxes)).toEqual([
    [2, 1],
    [1, 4],
    [9, 1],
    [10, 4],
  ]);
  expect(boxes[0]).toMatchObject({ width: 3, height: 2 });
  expect([...boxes[0].pixels].sort((a, b) => a - b)).toEqual([16, 17, 18, 30, 31, 32]);
});

test("a round box is one box with its whole width and height", () => {
  const [box, ...others] = boxesOf(".....", "..o..", ".ooo.", "..o..", ".....");
  expect(others).toEqual([]);
  expect(box).toMatchObject({ x: 1, y: 1, width: 3, height: 3 });
});

test("areas at the edge and small gaps in the design are not boxes", () => {
  const boxes = boxesOf("oo.......", "oo.oooo..", "...oooo..", ".o.oooo..", ".........");
  expect(places(boxes)).toEqual([[3, 1]]);
});

test("a picture without areas has no boxes", () => {
  expect(boxesOf("...", "...", "...")).toEqual([]);
  expect(boxesOf("ooo", "ooo", "ooo")).toEqual([]);
});
