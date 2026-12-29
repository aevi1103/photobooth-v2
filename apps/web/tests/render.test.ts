import { expect, test } from "vitest";
import { outputSize } from "@/features/filters/lib/render";

test.each([
  [6240, 4160, 4096, { width: 4096, height: 2731 }],
  [6240, 4160, 16384, { width: 6240, height: 4160 }],
  [4160, 6240, 4096, { width: 2731, height: 4096 }],
])("%i x %i with a %i limit", (width, height, limit, expected) => {
  expect(outputSize(width, height, limit)).toEqual(expected);
});
