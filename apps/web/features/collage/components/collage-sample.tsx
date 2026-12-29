"use client";

import { useResource } from "@/hooks/use-resource";
import { drawSample, loadSampleParts } from "../lib/collage-sample";
import type { Collage } from "../types/collage";

type Props = { collage: Collage; title: string; font: string; photoId: string | undefined };

function Sample({ collage, title, font, photoId }: Props) {
  const { value: parts } = useResource(
    () => loadSampleParts(photoId, title, font, collage.background),
    ({ background }) => background?.close(),
  );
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
  return <Sample key={JSON.stringify([photoId, title, font, collage.background])} {...props} />;
}
