import { isUpright, type Orientation } from "@/lib/orientation";
import { COLUMN_COUNTS, PAPER, STRIP } from "../constants/collage";
import type { Collage, Texts } from "../types/collage";
import type { Box } from "./collage";

type Layout = {
  width: number;
  photos: Box[];
  above: Box | null;
  below: Box | null;
};
type Sheet = { width: number; columns: number; texts: Texts };
type Shapes = { narrowest: number; widest: number };

const MM = 600 / 25.4;
const FILM_EDGE = 110;
const MIN_LINE = { strip: 220, full: 300 };
const MOST_FOR_LARGER_TEXT = 1 / 4;
const NEARLY_EQUAL = 0.93;
const CAMERA_SHAPE = 3 / 2;
const STRIP_SHAPES: Record<number, number> = { 2: 1, 3: 5 / 4 };

const CARD_EDGE = 0.05;
const CARD_BOTTOM = 0.15;

const ONE_CARD = { top: 0.12, edge: 0.09, photoShape: 3 / 4 };

const cardShape = (photoShape: number) =>
  1 / ((1 - 2 * CARD_EDGE) / photoShape + CARD_EDGE + CARD_BOTTOM);

export function photoIn(design: Collage["design"], { x, y, width, height }: Box): Box {
  if (design !== "polaroid") return { x, y, width, height };
  const edge = width * CARD_EDGE;
  return {
    x: x + edge,
    y: y + edge,
    width: width - 2 * edge,
    height: height - edge - width * CARD_BOTTOM,
  };
}

const shapesOf = (orientation: Orientation): Shapes =>
  isUpright(orientation)
    ? { narrowest: 1 / CAMERA_SHAPE, widest: 1 }
    : { narrowest: 1, widest: CAMERA_SHAPE };

function layOut(
  { photos: count, border, gap: between, design, full, text_size }: Collage,
  { width: sheet, columns, texts }: Sheet,
  shapes: Shapes,
): Layout {
  const boxShape = design === "polaroid" ? cardShape : (shape: number) => shape;
  const edge = border * MM;
  const gap = between * MM;
  const x = edge + (design === "film" ? FILM_EDGE : 0);
  const inside = sheet - 2 * x;
  const rows = Math.ceil(count / columns);
  const lines = texts.above.length + texts.below.length;
  const textRoom = lines * MIN_LINE[full ? "full" : "strip"];
  const places = [texts.above, texts.below].filter(({ length }) => length > 0).length;
  const free = PAPER.height - 2 * edge;
  const roomAcross = (inside - (columns - 1) * gap) / columns;
  const photoRoom = free - (rows - 1 + places) * gap - textRoom;
  const largerText = textRoom * Math.max(0, text_size / 100 - 1);
  const roomDown = (photoRoom - Math.min(largerText, photoRoom * MOST_FOR_LARGER_TEXT)) / rows;
  const width = Math.min(roomAcross, roomDown * boxShape(shapes.widest));
  const height = Math.min(roomDown, width / boxShape(shapes.narrowest));
  const all = rows * height + (rows - 1) * gap;
  const spareAbove = (free - all) * (lines ? texts.above.length / lines : 1 / 2);
  const top = edge + spareAbove;
  const photos = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const left = (sheet - inRow * width - (inRow - 1) * gap) / 2;
    return {
      x: left + (i % columns) * (width + gap),
      y: top + row * (height + gap),
      width,
      height,
    };
  });
  const footer = top + all + gap;
  return {
    width: sheet,
    photos,
    above: texts.above.length ? { x, y: edge, width: inside, height: spareAbove - gap } : null,
    below: texts.below.length
      ? { x, y: footer, width: inside, height: PAPER.height - edge - footer }
      : null,
  };
}

function onePolaroid(texts: Texts): Layout {
  const { width, height } = PAPER;
  const x = width * ONE_CARD.edge;
  const y = width * ONE_CARD.top;
  const photo = { width: width - 2 * x, height: (width - 2 * x) / ONE_CARD.photoShape };
  const footer = y + photo.height;
  return {
    width,
    photos: [{ x, y, ...photo }],
    above: null,
    below: texts.below.length
      ? { x, y: footer, width: photo.width, height: height - footer }
      : null,
  };
}

const gridLayout = (collage: Collage, texts: Texts, orientation: Orientation, columns: number) =>
  layOut(collage, { width: PAPER.width, columns, texts }, shapesOf(orientation));

export const columnCounts = (photos: number) => COLUMN_COUNTS.filter((count) => count <= photos);

export function suggestedColumns(collage: Collage, texts: Texts, orientation: Orientation) {
  const camera = isUpright(orientation) ? 1 / CAMERA_SHAPE : CAMERA_SHAPE;
  const shown = (columns: number) => {
    const [box] = gridLayout(collage, texts, orientation, columns).photos;
    const { width, height } = photoIn(collage.design, box);
    const shape = width / height;
    const kept = Math.min(shape / camera, camera / shape);
    const filled = collage.photos / (Math.ceil(collage.photos / columns) * columns);
    return width * height * kept * filled;
  };
  return columnCounts(collage.photos).reduce((best, next) =>
    shown(next) > shown(best) * NEARLY_EQUAL ? next : best,
  );
}

export function collageLayout(collage: Collage, texts: Texts, orientation: Orientation): Layout {
  if (collage.photos === 1) return onePolaroid(texts);
  if (!collage.full) {
    const shape = STRIP_SHAPES[collage.photos] ?? CAMERA_SHAPE;
    return layOut(
      collage,
      { width: STRIP, columns: 1, texts },
      { narrowest: shape, widest: shape },
    );
  }
  const columns = collage.columns || suggestedColumns(collage, texts, orientation);
  return gridLayout(collage, texts, orientation, Math.min(columns, collage.photos));
}
