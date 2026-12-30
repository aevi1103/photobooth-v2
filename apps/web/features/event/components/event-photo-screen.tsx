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
      <span className="absolute inset-0 flex items-center justify-evenly gap-10 p-10">
        <img
          ref={(element) => {
            if (failedBeforeHydration(element)) setBrokenImage(image);
          }}
          src={src}
          alt=""
          onError={() => setBrokenImage(image)}
          className="max-h-[calc(100dvh-5rem)] max-w-[53dvw] shrink-0 rounded-[calc(var(--radius)*2)] shadow-[0_2rem_4rem_rgb(0_0_0/60%),0_0_5rem_rgb(255_255_255/25%)] motion-safe:animate-float"
        />
        <span className="flex max-h-full min-w-0 flex-col items-center justify-center gap-8 text-center">
          {children}
        </span>
      </span>
    </span>
  );
}
