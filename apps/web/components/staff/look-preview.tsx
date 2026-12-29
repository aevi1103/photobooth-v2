"use client";

import { useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/filters";
import { createRenderer } from "@/lib/render";

type Loaded = { image: ImageBitmap; renderer: ReturnType<typeof createRenderer> };

async function load(id: string, canvas: HTMLCanvasElement): Promise<Loaded> {
  const response = await fetch(`/api/photos/${id}/original`);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { resizeWidth: 1200, resizeQuality: "high" });
  return { image, renderer: createRenderer(canvas) };
}

/** The newest photo with the look that is being edited. */
export function LookPreview({ photoId, look }: { photoId: string | undefined; look: Look }) {
  const frame = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!photoId) return;
    // A canvas cannot be used again once its renderer is destroyed, so each photo gets a new one.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 size-full object-contain";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Newest photo with these settings");
    frame.current?.append(canvas);
    let left = false;
    const promise = load(photoId, canvas);
    promise.then(
      (loaded) => !left && setPhoto(loaded),
      (error) => console.error("look preview:", error),
    );
    return () => {
      left = true;
      canvas.remove();
      setPhoto(null);
      promise.then(
        ({ image, renderer }) => {
          image.close();
          renderer.destroy();
        },
        () => {},
      );
    };
  }, [photoId]);

  useEffect(() => {
    photo?.renderer.draw(photo.image, look);
  }, [photo, look]);

  return (
    <div ref={frame} className="relative grid aspect-3/2 w-full place-items-center rounded-md bg-card">
      {!photoId && <p className="text-lg text-muted-foreground">Take a test shot to see a preview.</p>}
    </div>
  );
}
