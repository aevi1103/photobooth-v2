import { useState } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";

type Options = { onSecond?: () => void; onDone: () => void };

export function useSecondsLeft(from: number, { onSecond, onDone }: Options) {
  const [secondsLeft, setSecondsLeft] = useState(from);
  useMountEffect(() => {
    let seconds = from;
    onSecond?.();
    const timer = setInterval(() => {
      seconds -= 1;
      if (seconds > 0) {
        setSecondsLeft(seconds);
        onSecond?.();
        return;
      }
      clearInterval(timer);
      onDone();
    }, 1_000);
    return () => clearInterval(timer);
  });
  return secondsLeft;
}
