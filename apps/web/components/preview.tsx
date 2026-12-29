"use client";

import { VideoOff } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { SHARPEN_ID, showLivePicture } from "@/lib/live-picture";

function SharpenFilter() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id={SHARPEN_ID} colorInterpolationFilters="sRGB">
        <feConvolveMatrix
          order="3"
          kernelMatrix="0 -0.3 0 -0.3 2.2 -0.3 0 -0.3 0"
          edgeMode="duplicate"
          preserveAlpha="true"
        />
      </filter>
    </svg>
  );
}

export function Preview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [available, setAvailable] = useState(true);
  useMountEffect(() => showLivePicture(canvas.current!, setAvailable));

  return (
    <div className="relative mx-auto aspect-3/2 h-full max-w-full overflow-hidden bg-card">
      <SharpenFilter />
      <canvas
        ref={canvas}
        role="img"
        aria-label="Live picture"
        className="size-full -scale-x-101 scale-y-101 object-cover"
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
