"use client";

import { useSecondsLeft } from "@/hooks/use-seconds-left";

export function NextGuestTimer({ from, onDone }: { from: number; onDone: () => void }) {
  const seconds = useSecondsLeft(from, { onDone });
  return (
    <p role="timer" className="absolute top-8 right-10 text-2xl font-medium tabular-nums">
      Next photo in <span className="text-4xl font-bold">{seconds}</span>
    </p>
  );
}
