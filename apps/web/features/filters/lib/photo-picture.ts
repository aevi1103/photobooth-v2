import { loadPhoto } from "@/lib/load-photo";
import type { Look } from "../types/look";
import { createRenderer } from "./render";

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

export function copyTo(target: HTMLCanvasElement, { canvas, draw }: LookPicture, look: Look) {
  draw(look);
  target.width = canvas.width;
  target.height = canvas.height;
  target.getContext("2d")!.drawImage(canvas, 0, 0);
}
