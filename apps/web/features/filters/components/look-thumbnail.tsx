"use client";

import { cn } from "cn";
import { copyTo, type LookPicture } from "../lib/photo-picture";
import type { Look } from "../types/look";

type Props = { picture: LookPicture | null; look: Look; className?: string };

export function LookThumbnail({ picture, look, className }: Props) {
  return (
    <canvas
      ref={(canvas) => {
        if (canvas && picture) copyTo(canvas, picture, look);
      }}
      aria-hidden
      className={cn("block h-16 w-24 rounded-sm bg-card object-cover", className)}
    />
  );
}
