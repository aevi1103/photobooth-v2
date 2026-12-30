"use client";

import { useId } from "react";
import { EventPhotoScreen } from "@/features/event/components/event-photo-screen";
import type { BoothEvent } from "@/features/event/types/event";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { EventText } from "./event-text";

type Props = { event: BoothEvent; onShown: () => void; onStart: () => void };

export function StartScreen({ event, onShown, onStart }: Props) {
  const id = useId();
  useMountEffect(onShown);

  const invitation = (
    <>
      <EventText id={id} event={event} />
      <span className="shrink-0 rounded-[calc(var(--radius)*8)] bg-primary px-12 py-7 text-center font-heading text-5xl font-bold text-balance text-primary-foreground shadow-2xl group-focus-visible:ring-8 group-focus-visible:ring-ring group-active:scale-95 motion-safe:transition-transform 2xl:px-16 2xl:py-8 2xl:text-6xl">
        Touch to start
      </span>
    </>
  );
  const overLivePicture = (
    <span className="absolute inset-0 flex flex-col items-center justify-end gap-6 bg-linear-to-t from-background/90 to-transparent to-70% px-10 pb-16 text-foreground">
      {invitation}
    </span>
  );

  return (
    <button
      type="button"
      aria-label="Touch to start"
      aria-describedby={id}
      onClick={onStart}
      className="group absolute inset-0 outline-none"
    >
      <EventPhotoScreen image={event.image} fallback={overLivePicture}>
        {invitation}
      </EventPhotoScreen>
    </button>
  );
}
