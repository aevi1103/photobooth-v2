import { useEffect, useState } from "react";

/** Counts down once a second, then calls `onDone`, which must keep its identity between renders. */
export function useSecondsLeft(from: number, onDone: () => void) {
  const [left, setLeft] = useState(from);
  const finished = left <= 0;
  useEffect(() => {
    if (finished) return onDone();
    const timer = setInterval(() => setLeft((seconds) => seconds - 1), 1_000);
    return () => clearInterval(timer);
  }, [finished, onDone]);
  return Math.max(left, 1);
}
