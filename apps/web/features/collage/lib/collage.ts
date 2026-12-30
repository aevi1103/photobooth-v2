import { textOn } from "@/lib/color";
import { loadPhoto } from "@/lib/load-photo";
import { PAPER, STRIP } from "../constants/collage";
import type { Collage, Mode } from "../types/collage";

const MM = 600 / 25.4;
const FILM_EDGE = 110; // room for the holes
/** The camera takes 3:2. With fewer photos on a strip, each is taller and loses a little at its sides. */
const SHAPE: Record<number, number> = { 2: 1, 3: 5 / 4, 4: 3 / 2 };

export type Picture = HTMLCanvasElement | ImageBitmap;
export type Box = { x: number; y: number; width: number; height: number };

export const modeOf = ({ enabled, framed }: Collage): Mode => {
  if (!enabled) return "photo";
  return framed ? "frame" : "collage";
};

export const activeFrame = (collage: Collage) =>
  modeOf(collage) === "frame" ? collage.frame : null;

export const makesPrint = (collage: Collage) =>
  modeOf(collage) === "collage" || activeFrame(collage) !== null;

export const shotCount = (collage: Collage) =>
  makesPrint(collage) ? (activeFrame(collage)?.photos ?? collage.photos) : 1;

export const isCollage = (ids: string[], collage: Collage) =>
  ids.length > 1 || activeFrame(collage)?.photos === 1;

/** Where everything goes on one strip. The title gets what the photos leave free; without one, they sit in the middle. */
export function stripLayout(
  { photos: count, border, design }: Collage,
  titled: boolean,
): { photos: Box[]; title: Box | null } {
  const gap = border * MM;
  const x = gap + (design === "film" ? FILM_EDGE : 0);
  const width = STRIP - 2 * x;
  const height = width / SHAPE[count];
  const all = count * height + (count - 1) * gap;
  const top = titled ? gap : (PAPER.height - all) / 2;
  const photos = Array.from({ length: count }, (_, i) => ({
    x,
    y: top + i * (height + gap),
    width,
    height,
  }));
  const below = top + all + gap;
  return {
    photos,
    title: titled ? { x, y: below, width, height: PAPER.height - gap - below } : null,
  };
}

/** At most `count` lines of similar length. */
export function titleLines(title: string, count: number): string[] {
  const target = title.length / count;
  const lines: string[] = [];
  for (const word of title.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (lines.length === count || `${last} ${word}`.length <= target))
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export type TitleFont = { family: string; weight: number };

/** A font of app/fonts.ts, ready to draw with. */
export async function loadTitleFont(title: string, font: string): Promise<TitleFont> {
  const family = getComputedStyle(document.documentElement).getPropertyValue(`--font-${font}`);
  const [face] = await document.fonts.load(`700 100px ${family}`, title || "A").catch(() => []);
  return { family, weight: face?.weight === "400" ? 400 : 700 }; // a script font has one weight, and a faked bold looks smeared
}

/** The picture behind a strip, or null for the plain color: a guest never waits long for it. */
export async function loadBackground(id: string | null): Promise<ImageBitmap | null> {
  if (!id) return null;
  const init = { signal: AbortSignal.timeout(5_000) };
  return loadPhoto(`/api/event-image/${id}`, undefined, init).catch((error) => {
    console.error("collage background:", error);
    return null;
  });
}

/** Fills the box with the middle of the picture. */
export function drawCover(context: CanvasRenderingContext2D, source: Picture, box: Box) {
  const scale = Math.max(box.width / source.width, box.height / source.height);
  const [w, h] = [box.width / scale, box.height / scale];
  context.drawImage(
    source,
    (source.width - w) / 2,
    (source.height - h) / 2,
    w,
    h,
    box.x,
    box.y,
    box.width,
    box.height,
  );
}

/** Black or white, whichever reads better on what is drawn in this box. */
function inkOn({ canvas }: CanvasRenderingContext2D, { x, y, width, height }: Box) {
  const scale = canvas.width / PAPER.width;
  const pixel = Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
  const context = pixel.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, x * scale, y * scale, width * scale, height * scale, 0, 0, 1, 1);
  const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  return textOn(`#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`);
}

function drawTitle(
  context: CanvasRenderingContext2D,
  title: string,
  { family, weight }: TitleFont,
  box: Box,
) {
  const font = (size: number) => `${weight} ${size}px ${family}`;
  context.font = font(100);
  const options = [1, 2, 3].map((count) => {
    const lines = titleLines(title, count);
    const widest = Math.max(...lines.map((line) => context.measureText(line).width)) / 100;
    return {
      lines,
      size: Math.min(220, (box.width * 0.92) / widest, (box.height * 0.9) / (lines.length * 1.25)),
    };
  });
  const { lines, size } = options.reduce((best, next) => (next.size > best.size ? next : best));
  context.font = font(size);
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [i, line] of lines.entries()) {
    context.fillText(
      line,
      box.x + box.width / 2,
      box.y + box.height / 2 + (i - (lines.length - 1) / 2) * size * 1.25,
    );
  }
}

/** Fills the whole canvas, whatever its size. `photo(i)` is asked for one photo at a time, so they can share a canvas. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  photo: (index: number) => Picture,
  collage: Collage,
  title: string,
  font: TitleFont,
  background: Picture | null,
) {
  const { canvas } = context;
  const layout = stripLayout(collage, Boolean(title));
  context.setTransform(canvas.width / PAPER.width, 0, 0, canvas.height / PAPER.height, 0, 0);
  context.imageSmoothingQuality = "high";
  context.fillStyle = collage.color;
  context.fillRect(0, 0, PAPER.width, PAPER.height);
  if (background)
    drawCover(context, background, { x: 0, y: 0, width: STRIP, height: PAPER.height });
  for (const [i, box] of layout.photos.entries()) {
    const { x, y, width, height } = box;
    context.save();
    context.beginPath();
    context.roundRect(x, y, width, height, collage.design === "rounded" ? 60 : 0);
    context.clip();
    drawCover(context, photo(i), box);
    context.restore();
    if (collage.design === "line") {
      context.strokeStyle = collage.color;
      context.lineWidth = 8;
      context.strokeRect(x + 40, y + 40, width - 80, height - 80);
    }
  }
  if (collage.design === "film") {
    const edge = layout.photos[0].x;
    const x = (edge - 60) / 2;
    context.fillStyle = inkOn(context, { x: 0, y: 0, width: edge, height: PAPER.height });
    context.beginPath();
    for (let y = 30; y < PAPER.height; y += 120) {
      for (const left of [x, STRIP - x - 60]) context.roundRect(left, y, 60, 60, 14);
    }
    context.fill();
  }
  if (layout.title) {
    const ink = inkOn(context, layout.title);
    context.fillStyle = ink;
    if (background) {
      context.shadowColor = ink === "#000000" ? "#ffffff" : "#000000";
      context.shadowBlur = (40 * canvas.width) / PAPER.width;
    }
    drawTitle(context, title, font, layout.title);
    context.shadowColor = "transparent";
  }
  context.resetTransform();
  const half = canvas.width / 2;
  context.drawImage(canvas, 0, 0, half, canvas.height, half, 0, half, canvas.height);
}
