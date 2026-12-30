"use client";

import { type ReactNode, useState } from "react";
import { Waves } from "@/components/waves";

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
      <span className="absolute inset-0 bg-background/75">
        <Waves />
      </span>
      <span className="absolute inset-0 grid grid-cols-[1.4fr_1fr] grid-rows-[minmax(0,1fr)] gap-10 p-10">
        <span className="relative">
          <img
            ref={(element) => {
              if (failedBeforeHydration(element)) setBrokenImage(image);
            }}
            src={src}
            alt=""
            onError={() => setBrokenImage(image)}
            className="absolute inset-0 m-auto max-h-full max-w-full rounded-[calc(var(--radius)*2)] shadow-[0_2rem_4rem_rgb(0_0_0/60%),0_0_5rem_rgb(255_255_255/25%)] motion-safe:animate-float"
          />
        </span>
        <span className="flex min-w-0 flex-col items-center justify-center gap-8 text-center">
          {children}
        </span>
      </span>
    </span>
  );
}
