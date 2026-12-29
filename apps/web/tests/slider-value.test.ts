import { expect, test } from "vitest";
import { parseValue } from "@/lib/slider-value";

const wb = { min: -9, max: 9, whole: true };
const ev = { min: -2, max: 2 };

test.each([
  ["-4", wb, -4],
  ["+2", wb, 2],
  [" 9 ", wb, 9],
  ["\u22121", wb, -1], // the minus sign that recipes are printed with
  ["0.7", ev, 0.7],
  ["0,7", ev, 0.7],
  [".5", ev, 0.5],
])("accepts %j", (text, limits, expected) =>
  expect(parseValue(text, limits)).toEqual({ value: expected }),
);

test.each([
  ["10", wb, "Use -9 to 9"],
  ["1.5", wb, "Use a whole number"],
  ["", wb, "Use a number"],
  ["-", wb, "Use a number"],
  ["2x", wb, "Use a number"],
  ["1e1", wb, "Use a number"],
  ["Infinity", ev, "Use a number"],
  ["2.1", ev, "Use -2 to 2"],
])("refuses %j", (text, limits, error) => expect(parseValue(text, limits)).toEqual({ error }));
