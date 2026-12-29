"use client";

import { useCallback, useEffect } from "react";
import { beep } from "@/lib/beep";
import { useSecondsLeft } from "@/lib/use-seconds-left";

export function Countdown({
  from,
  label,
  onDone,
}: {
  from: number;
  label?: string;
  onDone: () => void;
}) {
  const shoot = useCallback(() => {
    beep(1320, 0.5);
    onDone();
  }, [onDone]);
  const seconds = useSecondsLeft(from, shoot);
  useEffect(() => beep(880, 0.15), [seconds]);

  return (
    <div className="absolute inset-0 grid place-items-center">
      <p
        key={seconds}
        role="timer"
        aria-live="assertive"
        className="font-heading text-[24rem] leading-none font-bold text-white tabular-nums drop-shadow-[0_0_40px_rgb(0_0_0/70%)] motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:fade-in"
      >
        {seconds}
      </p>
      {label && (
        <p className="absolute top-10 rounded-full bg-black/60 px-8 py-3 text-4xl font-bold text-white tabular-nums">
          {label}
        </p>
      )}
    </div>
  );
}
