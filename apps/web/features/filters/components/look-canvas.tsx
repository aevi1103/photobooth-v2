"use client";

import type { LookPicture } from "../lib/photo-picture";
import type { Look } from "../types/look";

type Props = { picture: LookPicture; look: Look; label: string };

export function LookCanvas({ picture, look, label }: Props) {
  return (
    <div
      role="img"
      aria-label={label}
      className="absolute inset-0"
      ref={(frame) => {
        picture.draw(look);
        frame?.append(picture.canvas);
        return () => picture.canvas.remove();
      }}
    />
  );
}
