import { useId, useState } from "react";
import { EventPhotoScreen } from "@/components/booth/event-photo-screen";
import type { BoothEvent } from "@/lib/booth-settings";

/** Waits for a guest. With an event image it covers the live picture; without one, the text goes over it. */
export function StartScreen({ event, onStart }: { event: BoothEvent; onStart: () => void }) {
  const id = useId();
  const [broken, setBroken] = useState<string | null>(null);
  const image = event.image === broken ? null : event.image;
  const text = (
    <span
      id={id}
      className="flex min-h-0 max-w-full flex-col items-center gap-6 overflow-hidden text-center empty:hidden"
    >
      {event.title && (
        <span className="px-[0.2em] pt-[0.25em] pb-[0.15em] font-heading text-6xl font-bold text-balance break-words 2xl:text-8xl">
          {event.title}
        </span>
      )}
      {event.details && (
        <span className="line-clamp-5 shrink-0 text-2xl whitespace-pre-line break-words 2xl:text-4xl">
          {event.details}
        </span>
      )}
    </span>
  );
  const start = (
    <span className="shrink-0 rounded-[calc(var(--radius)*8)] bg-primary px-12 py-7 text-center font-heading text-5xl font-bold text-balance text-primary-foreground shadow-2xl group-focus-visible:ring-8 group-focus-visible:ring-ring group-active:scale-95 motion-safe:transition-transform 2xl:px-16 2xl:py-8 2xl:text-6xl">
      Touch to start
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
      {image ? (
        <EventPhotoScreen image={image} onBroken={() => setBroken(image)}>
          {text}
          {start}
        </EventPhotoScreen>
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-end gap-6 bg-linear-to-t from-black/80 to-transparent to-70% px-10 pb-16 text-white">
          {text}
          {start}
        </span>
      )}
    </button>
  );
}
