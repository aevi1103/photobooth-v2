"use client";

import { copyTo, type LookPicture } from "../lib/photo-picture";
import type { Look } from "../types/look";

export function LookThumbnail({ picture, look }: { picture: LookPicture | null; look: Look }) {
  return (
    <canvas
      ref={(canvas) => {
        if (canvas && picture) copyTo(canvas, picture, look);
      }}
      aria-hidden
      className="block h-16 w-24 rounded-sm bg-card object-cover"
    />
  );
}
