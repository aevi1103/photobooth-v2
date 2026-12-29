"use client";

import { useEffect, useState } from "react";

export function Countdown({ onDone }: { onDone: () => void }) {
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    const timer = setTimeout(() => (seconds > 1 ? setSeconds(seconds - 1) : onDone()), 1_000);
    return () => clearTimeout(timer);
  }, [seconds, onDone]);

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
    </div>
  );
}
