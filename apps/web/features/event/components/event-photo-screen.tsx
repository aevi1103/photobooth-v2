"use client";

import { type ReactNode, useState } from "react";

type Props = { image: string | null; fallback: ReactNode; children: ReactNode };

const failedBeforeHydration = (image: HTMLImageElement | null) =>
  Boolean(image?.complete && !image.naturalWidth);

export function EventPhotoScreen({ image, fallback, children }: Props) {
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  if (!image || image === brokenImage) return fallback;

  const src = `/api/event-image/${image}`;
  return (
    <span className="absolute inset-0 overflow-hidden bg-background text-foreground">
      <span
        aria-hidden
        className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl"
        style={{ backgroundImage: `url(${src})` }}
      />
      <span className="absolute inset-0 grid grid-cols-[1.4fr_1fr] grid-rows-[minmax(0,1fr)] gap-10 bg-background/75 p-10">
        <span className="relative">
          <img
            ref={(element) => {
              if (failedBeforeHydration(element)) setBrokenImage(image);
            }}
            src={src}
            alt=""
            onError={() => setBrokenImage(image)}
            className="absolute inset-0 m-auto max-h-full max-w-full rounded-[calc(var(--radius)*2)] border-8 border-white shadow-2xl 2xl:border-12"
          />
        </span>
        <span className="flex min-w-0 flex-col items-center justify-center gap-8 text-center">
          {children}
        </span>
      </span>
    </span>
  );
}
