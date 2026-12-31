"use client";

import { cn } from "cn";
import { ErrorAlert } from "@/components/error-alert";
import { useResource } from "@/hooks/use-resource";
import { isLandscape, type Orientation } from "@/lib/orientation";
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
  const landscape = Boolean(parts?.frame && isLandscape(parts.frame.paper));
  return (
    <canvas
      ref={(canvas) => {
        if (canvas && parts)
          drawSample(canvas, parts, collage, collageTexts(collage, title, font), orientation);
      }}
      role="img"
      aria-label="Sample"
      width={landscape ? 1200 : 800}
      height={landscape ? 800 : 1200}
      className={cn("border shadow-lg", landscape ? "w-full" : "h-[min(33rem,65dvh)]")}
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
        activeFrame(collage)?.orientation,
      ])}
      {...props}
    />
  );
}
