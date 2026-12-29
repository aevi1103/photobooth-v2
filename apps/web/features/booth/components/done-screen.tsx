"use client";

import { EventPhotoScreen } from "@/features/event/components/event-photo-screen";
import { useSecondsLeft } from "@/hooks/use-seconds-left";
import { MessageScreen } from "./message-screen";

const THANKS_SECONDS = 5;

export function DoneScreen({ image, onDone }: { image: string | null; onDone: () => void }) {
  const seconds = useSecondsLeft(THANKS_SECONDS, { onDone });
  return (
    <>
      <EventPhotoScreen image={image} fallback={<MessageScreen title="Thank you!" />}>
        <h1 className="font-heading text-6xl font-bold text-balance 2xl:text-8xl">Thank you!</h1>
      </EventPhotoScreen>
      <p role="timer" className="absolute top-8 right-10 text-2xl font-medium tabular-nums">
        Next photo in <span className="text-4xl font-bold">{seconds}</span>
      </p>
    </>
  );
}
