"use client";

import { useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { capturePhoto } from "../services/booth-api";
import { useBoothStore } from "../stores/booth-store";

export function Capturing({ id }: { id: string }) {
  const dispatch = useBoothStore((state) => state.dispatch);
  const onlyRequest = useRef<Promise<boolean>>(null);
  useMountEffect(() => {
    onlyRequest.current ??= capturePhoto(id);
    onlyRequest.current.then((taken) =>
      dispatch(
        taken ? { type: "CAPTURED", nextId: crypto.randomUUID() } : { type: "CAPTURE_FAILED" },
      ),
    );
  });
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Spinner className="size-24 text-white drop-shadow-[0_0_20px_rgb(0_0_0/70%)]" />
    </div>
  );
}
