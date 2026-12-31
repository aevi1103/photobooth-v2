import { loadPhoto } from "@/lib/load-photo";
import { isLandscape, isUpright, type Orientation } from "@/lib/orientation";
import { PAPER } from "../constants/collage";
import type { Frame, FrameOrientation } from "../types/collage";
import { type Box, drawCover, type Picture } from "./collage";
import { type FrameBox, findBoxes } from "./frame-boxes";

type Size = { width: number; height: number };

export type LoadedFrame = { image: ImageBitmap; boxes: Box[]; paper: Size };

export function paperOf(orientation: FrameOrientation, image: Size): Size {
  const landscape = orientation === "auto" ? isLandscape(image) : orientation === "landscape";
  return landscape ? { width: PAPER.height, height: PAPER.width } : PAPER;
}

const SCAN_HEIGHT = 1200;
const EDGE_ROUNDING = 5;
const EDGE_START = 30;
const EDGE_SHARPNESS = 4;
const isTransparent = (data: Uint8ClampedArray, i: number) => data[i + 3] < 128;
const isWhite = (data: Uint8ClampedArray, i: number) =>
  Math.min(data[i], data[i + 1], data[i + 2]) >= 250;

function toCanvas(image: ImageBitmap, longest: number) {
  const scale = longest / Math.max(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

function boxesWhere(
  { data, width, height }: ImageData,
  isOpen: (data: Uint8ClampedArray, i: number) => boolean,
) {
  const open = Uint8Array.from({ length: width * height }, (_, pixel) =>
    Number(isOpen(data, pixel * 4)),
  );
  return findBoxes(open, width, height);
}

function maskOf(boxes: FrameBox[], width: number, height: number) {
  const mask = new ImageData(width, height);
  for (const { pixels } of boxes) {
    for (const pixel of pixels) mask.data[pixel * 4 + 3] = 255;
  }
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.putImageData(mask, 0, 0);
  return { canvas, context };
}

function roundOff({ canvas, context }: ReturnType<typeof maskOf>) {
  const { width, height } = canvas;
  context.globalCompositeOperation = "copy";
  context.filter = `blur(${EDGE_ROUNDING}px)`;
  context.drawImage(canvas, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  for (let i = 3; i < pixels.data.length; i += 4) {
    pixels.data[i] = (pixels.data[i] - EDGE_START) * EDGE_SHARPNESS;
  }
  context.putImageData(pixels, 0, 0);
}

function cutOut(context: CanvasRenderingContext2D, boxes: FrameBox[]) {
  const mask = maskOf(boxes, context.canvas.width, context.canvas.height);
  roundOff(mask);
  context.globalCompositeOperation = "destination-out";
  context.drawImage(mask.canvas, 0, 0);
}

type PreparedFrame = { picture: Blob; boxes: number; landscape: boolean };

export async function prepareFrame(file: File): Promise<PreparedFrame> {
  const image = await createImageBitmap(file);
  const { canvas, context } = toCanvas(image, PAPER.height);
  image.close();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const transparent = boxesWhere(pixels, isTransparent);
  const boxes = transparent.length ? transparent : boxesWhere(pixels, isWhite);
  if (!transparent.length) cutOut(context, boxes);
  const picture = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no PNG"))), "image/png");
  });
  return { picture, boxes: boxes.length, landscape: isLandscape(canvas) };
}

export async function loadFrame(frame: Frame): Promise<LoadedFrame> {
  const init = { signal: AbortSignal.timeout(15_000) };
  const image = await loadPhoto(`/api/event-image/${frame.image}`, undefined, init);
  const { canvas, context } = toCanvas(image, SCAN_HEIGHT);
  const paper = paperOf(frame.orientation, image);
  const scale = Math.max(paper.width / canvas.width, paper.height / canvas.height);
  const left = (paper.width - canvas.width * scale) / 2;
  const top = (paper.height - canvas.height * scale) / 2;
  const found = boxesWhere(context.getImageData(0, 0, canvas.width, canvas.height), isTransparent);
  const boxes = found.map(({ x, y, width, height }) => ({
    x: left + (x - 1) * scale,
    y: top + (y - 1) * scale,
    width: (width + 2) * scale,
    height: (height + 2) * scale,
  }));
  return { image, boxes, paper };
}

export function photoWidth({ boxes }: { boxes: Box[] }, orientation: Orientation) {
  const shape = isUpright(orientation) ? 2 / 3 : 3 / 2;
  const widest = Math.max(...boxes.map(({ width, height }) => Math.max(width, height * shape)));
  return Math.min(3600, Math.ceil(widest));
}

export function drawFramed(
  context: CanvasRenderingContext2D,
  photo: (index: number) => Picture,
  { image, boxes, paper }: LoadedFrame,
  count: number,
) {
  const { canvas } = context;
  context.setTransform(canvas.width / paper.width, 0, 0, canvas.height / paper.height, 0, 0);
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, paper.width, paper.height);
  for (const [i, box] of boxes.entries()) drawCover(context, photo(i % count), box);
  drawCover(context, image, { x: 0, y: 0, ...paper });
  context.resetTransform();
}
