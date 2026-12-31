import { loadPhoto } from "@/lib/load-photo";
import type { Orientation } from "@/lib/orientation";
import type { Collage, Font, Texts } from "../types/collage";
import {
  activeFrame,
  drawCollage,
  type Fonts,
  loadBackground,
  loadFonts,
  type Picture,
  printOf,
} from "./collage";
import { drawFramed, type LoadedFrame, loadFrame } from "./frame";
import { collageFonts } from "./texts";

export type SampleParts = {
  photo: Picture;
  fonts: Fonts;
  background: ImageBitmap | null;
  frame: LoadedFrame | null;
};

function grayPhoto() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 3, height: 2 });
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#8a8a80";
  context.fillRect(0, 0, 3, 2);
  return canvas;
}

async function loadThumbnail(photoId: string | undefined): Promise<Picture> {
  if (!photoId) return grayPhoto();
  return loadPhoto(`/api/staff/photos/${photoId}/thumbnail`).catch((error) => {
    console.error("collage sample:", error);
    return grayPhoto();
  });
}

export async function loadSampleParts(
  photoId: string | undefined,
  font: Font,
  collage: Collage,
): Promise<SampleParts> {
  const chosen = activeFrame(collage);
  const [photo, fonts, background, frame] = await Promise.all([
    loadThumbnail(photoId),
    loadFonts("Aő", collageFonts(collage, font)),
    loadBackground(printOf(collage).background),
    chosen && loadFrame(chosen.image),
  ]);
  return { photo, fonts, background, frame };
}

export function closeSampleParts({ background, frame }: SampleParts) {
  background?.close();
  frame?.image.close();
}

/** The whole print, with the same photo in every place. */
export function drawSample(
  canvas: HTMLCanvasElement,
  { photo, fonts, background, frame }: SampleParts,
  collage: Collage,
  texts: Texts,
  orientation: Orientation,
) {
  const context = canvas.getContext("2d")!;
  if (frame) drawFramed(context, () => photo, frame, 1);
  else drawCollage(context, () => photo, printOf(collage), texts, fonts, background, orientation);
}
