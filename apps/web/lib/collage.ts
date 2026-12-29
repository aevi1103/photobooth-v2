import { textOn } from "@/lib/theme";

/** Also in apps/camera/booth/settings.py. */
export const DESIGNS = {
  plain: "Plain",
  rounded: "Rounded photos",
  line: "Inner line",
  film: "Film strip",
};
export type Collage = {
  enabled: boolean;
  photos: number;
  design: keyof typeof DESIGNS;
  border: number;
  color: string;
};
export const DEFAULT_COLLAGE: Collage = {
  enabled: false,
  photos: 3,
  design: "plain",
  border: 3,
  color: "#ffffff",
};

/** A 4x6 inch print at 600 dots per inch, with the same 2x6 inch strip twice. It is cut down the middle. */
export const PAPER = { width: 2400, height: 3600 };
export const STRIP = PAPER.width / 2;
const MM = 600 / 25.4;
const FILM_EDGE = 110; // room for the holes
/** The camera takes 3:2. With fewer photos on a strip, each is taller and loses a little at its sides. */
const SHAPE: Record<number, number> = { 2: 1, 3: 5 / 4, 4: 3 / 2 };

type Box = { x: number; y: number; width: number; height: number };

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

/** The theme's heading font, ready to draw with. */
export async function loadTitleFont(title: string): Promise<TitleFont> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--guest-heading");
  const [face] = await document.fonts.load(`700 100px ${family}`, title || "A").catch(() => []);
  return { family, weight: face?.weight === "400" ? 400 : 700 }; // a script font has one weight, and a faked bold looks smeared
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
  lines.forEach((line, i) =>
    context.fillText(
      line,
      box.x + box.width / 2,
      box.y + box.height / 2 + (i - (lines.length - 1) / 2) * size * 1.25,
    ),
  );
}

/** Fills the whole canvas, whatever its size. `photo(i)` is asked for one photo at a time, so they can share a canvas. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  photo: (index: number) => HTMLCanvasElement | ImageBitmap,
  collage: Collage,
  title: string,
  font: TitleFont,
) {
  const { canvas } = context;
  const layout = stripLayout(collage, Boolean(title));
  context.setTransform(canvas.width / PAPER.width, 0, 0, canvas.height / PAPER.height, 0, 0);
  context.imageSmoothingQuality = "high";
  context.fillStyle = collage.color;
  context.fillRect(0, 0, PAPER.width, PAPER.height);
  layout.photos.forEach(({ x, y, width, height }, i) => {
    const source = photo(i);
    const scale = Math.max(width / source.width, height / source.height);
    const [w, h] = [width / scale, height / scale];
    context.save();
    context.beginPath();
    context.roundRect(x, y, width, height, collage.design === "rounded" ? 60 : 0);
    context.clip();
    context.drawImage(
      source,
      (source.width - w) / 2,
      (source.height - h) / 2,
      w,
      h,
      x,
      y,
      width,
      height,
    );
    context.restore();
    if (collage.design === "line") {
      context.strokeStyle = collage.color;
      context.lineWidth = 8;
      context.strokeRect(x + 40, y + 40, width - 80, height - 80);
    }
  });
  context.fillStyle = textOn(collage.color);
  if (collage.design === "film") {
    const x = (layout.photos[0].x - 60) / 2;
    context.beginPath();
    for (let y = 30; y < PAPER.height; y += 120) {
      for (const left of [x, STRIP - x - 60]) context.roundRect(left, y, 60, 60, 14);
    }
    context.fill();
  }
  if (layout.title) drawTitle(context, title, font, layout.title);
  context.resetTransform();
  const half = canvas.width / 2;
  context.drawImage(canvas, 0, 0, half, canvas.height, half, 0, half, canvas.height);
}
