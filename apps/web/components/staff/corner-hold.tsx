"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const HOLD_MS = 3_000;

/** Staff open their screen by holding the top right corner. Nothing shows, so guests don't find it. */
export function CornerHold() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);

  return (
    <div
      aria-hidden
      className="absolute top-0 right-0 size-28 touch-none"
      onPointerDown={() => {
        cancel();
        timer.current = setTimeout(() => router.push("/staff"), HOLD_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
