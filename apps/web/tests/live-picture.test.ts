import { expect, test, vi } from "vitest";
import { drawFrame, newestPicture } from "@/lib/live-picture";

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

const CAMERA_FRAME = { width: 1024, height: 768 } as ImageBitmap;

test.each([
  ["landscape", 1024, 768, 0],
  ["portrait", 455, 683, 0],
  ["portrait-left", 683, 1024, -90],
  ["portrait-right", 683, 1024, 90],
] as const)(
  "a %s frame is %i x %i and turned by %i degrees",
  (orientation, width, height, turn) => {
    const context = { setTransform: vi.fn(), rotate: vi.fn(), drawImage: vi.fn(), filter: "" };
    const canvas = { width: 0, height: 0, getContext: () => context };
    drawFrame(canvas as unknown as HTMLCanvasElement, CAMERA_FRAME, orientation);
    expect([canvas.width, canvas.height]).toEqual([width, height]);
    expect(context.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, width / 2, height / 2);
    expect(context.rotate).toHaveBeenCalledWith((turn * Math.PI) / 180);
    expect(context.drawImage).toHaveBeenCalledWith(CAMERA_FRAME, -512, -384);
  },
);
