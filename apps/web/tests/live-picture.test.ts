import { expect, test } from "vitest";
import { newestPicture } from "@/lib/live-picture";

const message = (...picture: number[]) => [0, 0, 0, picture.length, ...picture];
const read = (...bytes: number[]) => {
  const { picture, rest } = newestPicture(new Uint8Array(bytes));
  return { picture: picture && [...picture], rest: [...rest] };
};

test("only the newest whole picture is shown, and the rest is kept for later", () => {
  const half = message(7, 8, 9).slice(0, 5);
  expect(read(...message(1, 2), ...message(3, 4), ...half)).toEqual({
    picture: [3, 4],
    rest: half,
  });
});

test("a picture that is not complete waits for more", () => {
  expect(read(0, 0)).toEqual({ picture: null, rest: [0, 0] });
  expect(read(...message(1, 2, 3).slice(0, 6))).toEqual({
    picture: null,
    rest: [0, 0, 0, 3, 1, 2],
  });
});

test("an empty message is no picture", () => {
  expect(read(...message(1), ...message())).toEqual({ picture: [1], rest: [] });
  expect(read(...message())).toEqual({ picture: null, rest: [] });
});
