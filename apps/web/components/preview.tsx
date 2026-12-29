"use client";

import { VideoOff } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { showLivePicture } from "@/lib/live-picture";

export function Preview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [available, setAvailable] = useState(true);
  useMountEffect(() => showLivePicture(canvas.current!, setAvailable));

  return (
    <div className="relative mx-auto aspect-3/2 h-full max-w-full overflow-hidden bg-card">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Live picture"
        className="size-full -scale-x-100 object-cover"
      />
      {!available && (
        <div className="absolute inset-0 grid place-items-center bg-card">
          <Alert className="w-auto px-6 py-4">
            <VideoOff />
            <AlertTitle className="text-xl">Preview unavailable</AlertTitle>
          </Alert>
        </div>
      )}
    </div>
  );
}
