import { loadPhoto } from "@/lib/load-photo";
import type { Collage } from "../types/collage";
import { drawCollage, loadTitleFont, type TitleFont } from "./collage";

type Picture = HTMLCanvasElement | ImageBitmap;
export type SampleParts = { photo: Picture; font: TitleFont };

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
): Promise<SampleParts> {
  const [photo, titleFont] = await Promise.all([
    loadThumbnail(photoId),
    loadTitleFont(title, font),
  ]);
  return { photo, font: titleFont };
}

/** The whole print, with the same photo in every place. */
export function drawSample(
  canvas: HTMLCanvasElement,
  { photo, font }: SampleParts,
  collage: Collage,
  title: string,
) {
  drawCollage(canvas.getContext("2d")!, () => photo, collage, title, font);
}
