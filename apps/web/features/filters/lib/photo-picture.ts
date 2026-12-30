import { loadPhoto } from "@/lib/load-photo";
import type { Look } from "../types/look";
import { createRenderer, outputSize } from "./render";

/** A canvas with one photo. `draw` does nothing if it already shows this look. */
export type LookPicture = {
  canvas: HTMLCanvasElement;
  draw: (look: Look) => void;
  toJpeg: () => Promise<Blob>;
  destroy: () => void;
};

export function onlyNewLooks(draw: (look: Look) => void) {
  let drawn: Look | null = null;
  return (look: Look) => {
    if (look === drawn) return;
    draw(look);
    drawn = look; // last, so a failed one is tried again
  };
}

export async function loadPhotoPicture(
  path: string,
  options?: ImageBitmapOptions,
): Promise<LookPicture> {
  const image = await loadPhoto(path, options);
  const canvas = document.createElement("canvas");
  canvas.className = "size-full object-contain";
  const renderer = createRenderer(canvas);
  return {
    canvas,
    draw: onlyNewLooks((look) => renderer.draw(image, look)),
    toJpeg: renderer.toJpeg,
    destroy() {
      image.close();
      renderer.destroy();
    },
  };
}

export function copyTo(
  target: HTMLCanvasElement,
  { canvas, draw }: LookPicture,
  look: Look,
  maxEdge = Infinity,
) {
  draw(look);
  const { width, height } = outputSize(canvas.width, canvas.height, maxEdge);
  Object.assign(target, { width, height });
  const context = target.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, width, height);
}
