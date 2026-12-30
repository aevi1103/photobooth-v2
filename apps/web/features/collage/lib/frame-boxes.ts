import type { Box } from "./collage";

export type FrameBox = Box & { pixels: Uint32Array };

const MIN_SHARE = 0.2;

function floodFill(open: Uint8Array, width: number, height: number, start: number) {
  const queue = [start];
  open[start] = 0;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let next = 0; next < queue.length; next++) {
    const pixel = queue[next];
    const x = pixel % width;
    const y = (pixel - x) / width;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    const visit = (neighbor: number) => {
      if (!open[neighbor]) return;
      open[neighbor] = 0;
      queue.push(neighbor);
    };
    if (x > 0) visit(pixel - 1);
    if (x < width - 1) visit(pixel + 1);
    if (y > 0) visit(pixel - width);
    if (y < height - 1) visit(pixel + width);
  }
  const enclosed = left > 0 && top > 0 && right < width - 1 && bottom < height - 1;
  const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
  return { enclosed, box, pixels: Uint32Array.from(queue) };
}

const middle = (box: Box) => box.x + box.width / 2;

function byColumn(boxes: FrameBox[]) {
  const columns: FrameBox[][] = [];
  for (const box of boxes.toSorted((a, b) => middle(a) - middle(b))) {
    const column = columns.at(-1);
    if (column && middle(box) < column[0].x + column[0].width) column.push(box);
    else columns.push([box]);
  }
  return columns.flatMap((column) => column.sort((a, b) => a.y - b.y));
}

export function findBoxes(open: Uint8Array, width: number, height: number): FrameBox[] {
  const left = open.slice();
  const areas: FrameBox[] = [];
  for (let pixel = 0; pixel < left.length; pixel++) {
    if (!left[pixel]) continue;
    const { enclosed, box, pixels } = floodFill(left, width, height, pixel);
    if (enclosed) areas.push({ ...box, pixels });
  }
  const largest = areas.reduce((most, { pixels }) => Math.max(most, pixels.length), 0);
  return byColumn(areas.filter(({ pixels }) => pixels.length >= largest * MIN_SHARE));
}
