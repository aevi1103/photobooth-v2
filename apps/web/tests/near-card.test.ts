import { expect, test } from "vitest";
import { isNearCard } from "@/features/booth/lib/near-card";

const near = (current: number, count: number) =>
  Array.from({ length: count }, (_, index) => index).filter((index) =>
    isNearCard(index, current, count),
  );

test("only the cards a guest can see next are drawn, also around the end", () => {
  expect(near(4, 28)).toEqual([3, 4, 5, 6, 7]);
  expect(near(0, 28)).toEqual([0, 1, 2, 3, 27]);
  expect(near(27, 28)).toEqual([0, 1, 2, 26, 27]);
  expect(near(1, 2)).toEqual([0, 1]);
  expect(near(0, 1)).toEqual([0]);
});
