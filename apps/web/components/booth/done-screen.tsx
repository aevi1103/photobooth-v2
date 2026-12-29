import { useState } from "react";
import { EventPhotoScreen } from "@/components/booth/event-photo-screen";
import { MessageScreen } from "@/components/booth/message-screen";
import { useSecondsLeft } from "@/lib/use-seconds-left";

const SECONDS = 5;

/** Thanks the guest, and shows when the booth is ready for the next one. */
export function DoneScreen({ image, onDone }: { image: string | null; onDone: () => void }) {
  const [broken, setBroken] = useState(false);
  const seconds = useSecondsLeft(SECONDS, onDone);
  return (
    <>
      {image && !broken ? (
        <EventPhotoScreen image={image} onBroken={() => setBroken(true)}>
          <h1 className="font-heading text-6xl font-bold text-balance 2xl:text-8xl">Thank you!</h1>
        </EventPhotoScreen>
      ) : (
        <MessageScreen title="Thank you!" />
      )}
      <p role="timer" className="absolute top-8 right-10 text-2xl font-medium tabular-nums">
        Next photo in <span className="text-4xl font-bold">{seconds}</span>
      </p>
    </>
  );
}
