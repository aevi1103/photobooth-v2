"use client";

import { useMountEffect } from "@/hooks/use-mount-effect";
import { whenIdle } from "@/lib/when-idle";

export function IdleTimer({ ms, onIdle }: { ms: number; onIdle: () => void }) {
  useMountEffect(() => whenIdle(ms, onIdle));
  return null;
}
