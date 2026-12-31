import { textOn } from "@/lib/color";
import { loadPhoto } from "@/lib/load-photo";
import type { Orientation } from "@/lib/orientation";
import { PAPER } from "../constants/collage";
import type { Collage, Font, Mode, TextLine, Texts } from "../types/collage";
import { collageLayout, photoIn } from "./layout";

export type Picture = HTMLCanvasElement | ImageBitmap;
export type Box = { x: number; y: number; width: number; height: number };

export const modeOf = ({ enabled, framed }: Collage): Mode => {
  if (!enabled) return "photo";
  return framed ? "frame" : "collage";
};

export const activeFrame = (collage: Collage) =>
  modeOf(collage) === "frame" ? collage.frame : null;

export const isOnePolaroid = (collage: Collage) => modeOf(collage) === "photo" && collage.polaroid;

export const printOf = (collage: Collage): Collage =>
  isOnePolaroid(collage)
    ? {
        ...collage,
        photos: 1,
        full: true,
        columns: 1,
        design: "plain",
        color: collage.polaroid_color,
        background: null,
      }
    : collage;

export const makesPrint = (collage: Collage) =>
  modeOf(collage) === "collage" || isOnePolaroid(collage) || activeFrame(collage) !== null;

export const shotCount = (collage: Collage) =>
  makesPrint(collage) ? (activeFrame(collage)?.photos ?? printOf(collage).photos) : 1;

export const isCollage = (ids: string[], collage: Collage) =>
  ids.length > 1 || (makesPrint(collage) && shotCount(collage) === 1);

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

type TitleFont = { family: string; weight: number };

/** A font of app/fonts.ts, ready to draw with. */
async function loadTitleFont(title: string, font: string): Promise<TitleFont> {
  const family = getComputedStyle(document.documentElement).getPropertyValue(`--font-${font}`);
  const [face] = await document.fonts.load(`700 100px ${family}`, title || "A").catch(() => []);
  return { family, weight: face?.weight === "400" ? 400 : 700 }; // a script font has one weight, and a faked bold looks smeared
}

export type Fonts = Partial<Record<Font, TitleFont>>;

export async function loadFonts(text: string, fonts: Record<string, Font>): Promise<Fonts> {
  const names = [...new Set(Object.values(fonts))];
  const loaded = await Promise.all(
    names.map(async (name) => [name, await loadTitleFont(text, name)]),
  );
  return Object.fromEntries(loaded);
}

/** The picture behind a collage, or null for the plain color: a guest never waits long for it. */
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

export function fitText(
  { text, largest, scale }: TextLine,
  { width, height }: Pick<Box, "width" | "height">,
  widthOf: (line: string) => number,
) {
  const options = [1, 2, 3].map((count) => {
    const lines = titleLines(text, count);
    const widest = Math.max(...lines.map(widthOf));
    return {
      lines,
      fits: Math.min((width * 0.92) / widest, (height * 0.9) / (lines.length * 1.25)),
    };
  });
  const size = Math.min(largest, Math.max(...options.map(({ fits }) => fits))) * scale;
  return options
    .map(({ lines, fits }) => ({ lines, size: Math.min(size, fits) }))
    .reduce((best, next) => (next.size > best.size ? next : best));
}

function drawTitle(
  context: CanvasRenderingContext2D,
  line: TextLine,
  { family, weight }: TitleFont,
  box: Box,
) {
  const font = (size: number) => `${weight} ${size}px ${family}`;
  context.font = font(100);
  const { lines, size } = fitText(line, box, (part) => context.measureText(part).width / 100);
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

const LINE_HEIGHT = 420;

function drawTexts(
  context: CanvasRenderingContext2D,
  lines: TextLine[],
  fonts: Fonts,
  box: Box,
  onPicture: boolean,
) {
  const ink = inkOn(context, box);
  context.fillStyle = ink;
  if (onPicture) {
    context.shadowColor = ink === "#000000" ? "#ffffff" : "#000000";
    context.shadowBlur = (40 * context.canvas.width) / PAPER.width;
  }
  const lineHeight = LINE_HEIGHT * Math.max(1, ...lines.map(({ scale }) => scale));
  const height = lines.length > 1 ? Math.min(box.height / lines.length, lineHeight) : box.height;
  const top = box.y + (box.height - height * lines.length) / 2;
  for (const [i, line] of lines.entries()) {
    const font = fonts[line.font] ?? { family: "sans-serif", weight: 700 };
    drawTitle(context, line, font, { ...box, y: top + i * height, height });
  }
  context.shadowColor = "transparent";
}

function drawCard(context: CanvasRenderingContext2D, { x, y, width, height }: Box) {
  const unit = context.canvas.width / PAPER.width;
  context.shadowColor = "rgb(0 0 0 / 45%)";
  context.shadowBlur = 36 * unit;
  context.shadowOffsetY = 10 * unit;
  context.fillStyle = "#ffffff";
  context.fillRect(x, y, width, height);
  context.shadowColor = "transparent";
  context.shadowOffsetY = 0;
}

const TILTS = [-2, 1.5, -1, 2, -1.5];

/** Turned a little, and made smaller so that its corners stay in the box. */
function drawPolaroid(context: CanvasRenderingContext2D, photo: Picture, box: Box, index: number) {
  const { x, y, width, height } = box;
  const angle = (TILTS[index % TILTS.length] * Math.PI) / 180;
  const longest = Math.max(width / height, height / width);
  const scale = 1 / (Math.cos(angle) + Math.sin(Math.abs(angle)) * longest);
  context.save();
  context.translate(x + width / 2, y + height / 2);
  context.rotate(angle);
  context.scale(scale, scale);
  context.translate(-x - width / 2, -y - height / 2);
  drawCard(context, box);
  drawCover(context, photo, photoIn("polaroid", box));
  context.restore();
}

/** Fills the whole canvas, whatever its size. `photo(i)` is asked for one photo at a time, so they can share a canvas. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  photo: (index: number) => Picture,
  collage: Collage,
  texts: Texts,
  fonts: Fonts,
  background: Picture | null,
  orientation: Orientation,
) {
  const { canvas } = context;
  const layout = collageLayout(collage, texts, orientation);
  context.setTransform(canvas.width / PAPER.width, 0, 0, canvas.height / PAPER.height, 0, 0);
  context.imageSmoothingQuality = "high";
  context.fillStyle = collage.color;
  context.fillRect(0, 0, PAPER.width, PAPER.height);
  if (background)
    drawCover(context, background, { x: 0, y: 0, width: layout.width, height: PAPER.height });
  for (const [i, box] of layout.photos.entries()) {
    if (collage.design === "polaroid") {
      drawPolaroid(context, photo(i), box, i);
      continue;
    }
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
      for (const left of [x, layout.width - x - 60]) context.roundRect(left, y, 60, 60, 14);
    }
    context.fill();
  }
  const onPicture = background !== null;
  if (layout.above) drawTexts(context, texts.above, fonts, layout.above, onPicture);
  if (layout.below) drawTexts(context, texts.below, fonts, layout.below, onPicture);
  context.resetTransform();
  if (collage.full) return;
  const half = canvas.width / 2;
  context.drawImage(canvas, 0, 0, half, canvas.height, half, 0, half, canvas.height);
}
