import { loadPhoto } from "@/lib/load-photo";
import type { Collage } from "../types/collage";
import {
  activeFrame,
  drawCollage,
  loadBackground,
  loadTitleFont,
  type Picture,
  type TitleFont,
} from "./collage";
import { drawFramed, type LoadedFrame, loadFrame } from "./frame";

export type SampleParts = {
  photo: Picture;
  font: TitleFont;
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
  title: string,
  font: string,
  collage: Collage,
): Promise<SampleParts> {
  const chosen = activeFrame(collage);
  const [photo, titleFont, background, frame] = await Promise.all([
    loadThumbnail(photoId),
    loadTitleFont(title, font),
    loadBackground(collage.background),
    chosen && loadFrame(chosen.image),
  ]);
  return { photo, font: titleFont, background, frame };
}

export function closeSampleParts({ background, frame }: SampleParts) {
  background?.close();
  frame?.image.close();
}

/** The whole print, with the same photo in every place. */
export function drawSample(
  canvas: HTMLCanvasElement,
  { photo, font, background, frame }: SampleParts,
  collage: Collage,
  title: string,
) {
  const context = canvas.getContext("2d")!;
  if (frame) drawFramed(context, () => photo, frame, 1);
  else drawCollage(context, () => photo, collage, title, font, background);
}
