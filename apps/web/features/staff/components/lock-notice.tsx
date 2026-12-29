"use client";

import { useSecondsLeft } from "@/hooks/use-seconds-left";

export function LockNotice({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  return `Too many tries. Wait ${useSecondsLeft(seconds, { onDone })} seconds.`;
}
