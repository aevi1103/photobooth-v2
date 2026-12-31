"use client";

import { ErrorAlert } from "@/components/error-alert";
import { useResource } from "@/hooks/use-resource";
import type { Orientation } from "@/lib/orientation";
import { activeFrame } from "../lib/collage";
import { closeSampleParts, drawSample, loadSampleParts } from "../lib/collage-sample";
import { collageFonts, collageTexts } from "../lib/texts";
import type { Collage, Font } from "../types/collage";

type Props = {
  collage: Collage;
  title: string;
  font: Font;
  photoId: string | undefined;
  orientation: Orientation;
};

function Sample({ collage, title, font, photoId, orientation }: Props) {
  const { status, value: parts } = useResource(
    () => loadSampleParts(photoId, font, collage),
    closeSampleParts,
  );
  if (status === "failed") return <ErrorAlert>The sample cannot be shown.</ErrorAlert>;
  return (
    <canvas
      ref={(canvas) => {
        if (canvas && parts)
          drawSample(canvas, parts, collage, collageTexts(collage, title, font), orientation);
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
  const { photoId, font, collage } = props;
  return (
    <Sample
      key={JSON.stringify([
        photoId,
        collageFonts(collage, font),
        collage.background,
        activeFrame(collage)?.image,
      ])}
      {...props}
    />
  );
}
