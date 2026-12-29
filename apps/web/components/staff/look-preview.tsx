"use client";

import { useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/filters";
import { createRenderer } from "@/lib/render";

type Photo = {
  image: ImageBitmap;
  canvas: HTMLCanvasElement;
  renderer: ReturnType<typeof createRenderer>;
};

/** A photo to draw looks on. Null while it loads. */
export function usePhoto(id: string | undefined, width: number) {
  const [photo, setPhoto] = useState<Photo | null>(null);

  useEffect(() => {
    if (!id) return;
    async function load() {
      const response = await fetch(`/api/photos/${id}/original`);
      if (!response.ok) throw new Error(`photo: ${response.status}`);
      const image = await createImageBitmap(await response.blob(), {
        resizeWidth: width,
        resizeQuality: "high",
      });
      const canvas = document.createElement("canvas"); // cannot be used again once its renderer is destroyed
      canvas.className = "absolute inset-0 size-full object-contain";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Newest photo with these settings");
      return { image, canvas, renderer: createRenderer(canvas) };
    }
    let left = false;
    const promise = load();
    promise.then(
      (loaded) => !left && setPhoto(loaded),
      (error) => console.error("look preview:", error),
    );
    return () => {
      left = true;
      setPhoto(null);
      promise.then(
        ({ image, renderer }) => {
          image.close();
          renderer.destroy();
        },
        () => {},
      );
    };
  }, [id, width]);

  return photo;
}

/** A small picture of a look. All of them share one photo, because a browser allows only a few renderers. */
export function LookThumbnail({ photo, look }: { photo: Photo | null; look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!photo || !canvas.current) return;
    photo.renderer.draw(photo.image, look);
    canvas.current.width = photo.canvas.width;
    canvas.current.height = photo.canvas.height;
    canvas.current.getContext("2d")!.drawImage(photo.canvas, 0, 0);
  }, [photo, look]);
  return (
    <canvas ref={canvas} aria-hidden className="block h-16 w-24 rounded-sm bg-card object-cover" />
  );
}

/** The newest photo with the look that is being edited. */
export function LookPreview({ photoId, look }: { photoId: string | undefined; look: Look }) {
  const frame = useRef<HTMLDivElement>(null);
  const photo = usePhoto(photoId, 1200);

  useEffect(() => {
    if (!photo) return;
    const { canvas } = photo;
    frame.current?.append(canvas);
    return () => canvas.remove();
  }, [photo]);

  useEffect(() => {
    photo?.renderer.draw(photo.image, look);
  }, [photo, look]);

  return (
    <div
      ref={frame}
      className="relative grid aspect-3/2 w-full place-items-center rounded-md bg-card"
    >
      {!photoId && (
        <p className="text-lg text-muted-foreground">Take a test shot to see a preview.</p>
      )}
    </div>
  );
}
