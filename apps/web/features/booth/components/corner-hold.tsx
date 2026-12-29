"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";

const HOLD_MS = 3_000;

export function CornerHold() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  const openStaffAfterHold = () => {
    cancel();
    timer.current = setTimeout(() => router.push("/staff"), HOLD_MS);
  };
  useMountEffect(() => cancel);

  return (
    <div
      aria-hidden
      className="absolute top-0 right-0 size-28 touch-none"
      onPointerDown={openStaffAfterHold}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
