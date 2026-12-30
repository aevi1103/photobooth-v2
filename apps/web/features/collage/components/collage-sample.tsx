"use client";

import { ErrorAlert } from "@/components/error-alert";
import { useResource } from "@/hooks/use-resource";
import { activeFrame } from "../lib/collage";
import { closeSampleParts, drawSample, loadSampleParts } from "../lib/collage-sample";
import type { Collage } from "../types/collage";

type Props = { collage: Collage; title: string; font: string; photoId: string | undefined };

function Sample({ collage, title, font, photoId }: Props) {
  const { status, value: parts } = useResource(
    () => loadSampleParts(photoId, title, font, collage),
    closeSampleParts,
  );
  if (status === "failed") return <ErrorAlert>The sample cannot be shown.</ErrorAlert>;
  return (
    <canvas
      ref={(canvas) => {
        if (canvas && parts) drawSample(canvas, parts, collage, title);
      }}
      role="img"
      aria-label="Sample"
      width={800}
      height={1200}
      className="h-[min(33rem,65dvh)] border shadow-lg"
    />
  );
}

export function CollageSample(props: Props) {
  const { photoId, title, font, collage } = props;
  return (
    <Sample
      key={JSON.stringify([photoId, title, font, collage.background, activeFrame(collage)?.image])}
      {...props}
    />
  );
}
