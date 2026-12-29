import type { ReactNode } from "react";

type Props = { image: string; onBroken: () => void; children: ReactNode };

/** The event image as a framed print on the left, in front of a blurred copy of itself. Only spans, so a button can hold it. */
export function EventPhotoScreen({ image, onBroken, children }: Props) {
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
          {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and local */}
          <img
            src={src}
            alt=""
            onError={onBroken}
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
