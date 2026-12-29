"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { Choice } from "@/components/staff/choice";
import { ColorField } from "@/components/staff/color-field";
import { SliderRow } from "@/components/staff/slider-row";
import { chosen } from "@/components/staff/theme-panel";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Collage, DESIGNS, drawCollage, loadTitleFont } from "@/lib/collage";
import { COLORS, type Theme } from "@/lib/theme";

const FRAME_COLORS = { White: "#ffffff", Black: "#000000", ...COLORS };

type SampleProps = {
  collage: Collage;
  title: string;
  font: Theme["heading_font"];
  photoId: string | undefined;
};

/** The whole print, with the newest photo in every place. */
function Sample({ collage, title, font, photoId }: SampleProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);

  useEffect(() => {
    if (!photoId) return;
    let left = false;
    fetch(`/api/staff/photos/${photoId}/thumbnail`)
      .then((response) =>
        response.ok ? response.blob() : Promise.reject(new Error(`photo: ${response.status}`)),
      )
      .then((blob) => createImageBitmap(blob))
      .then((loaded) => !left && setPhoto(loaded))
      .catch((error) => console.error("collage sample:", error));
    return () => {
      left = true;
    };
  }, [photoId]);

  useEffect(() => {
    let left = false;
    const empty = Object.assign(document.createElement("canvas"), { width: 3, height: 2 });
    const context = empty.getContext("2d")!;
    context.fillStyle = "#8a8a80";
    context.fillRect(0, 0, 3, 2);
    loadTitleFont(title).then((loaded) => {
      if (!left && canvas.current)
        drawCollage(canvas.current.getContext("2d")!, () => photo ?? empty, collage, title, loaded);
    });
    return () => {
      left = true;
    };
  }, [photo, collage, title, font]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="Sample"
      width={800}
      height={1200}
      className="h-[min(33rem,65dvh)] border shadow-lg"
    />
  );
}

type Props = {
  collage: Collage;
  title: string;
  font: Theme["heading_font"];
  photoId: string | undefined;
  onChange: (collage: Collage) => void;
};

export function CollagePanel({ collage, title, font, photoId, onChange }: Props) {
  const change = (part: Partial<Collage>) => onChange({ ...collage, ...part });
  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-4">
        <ToggleGroup
          aria-label="Guests get"
          value={[collage.enabled ? "collage" : "photo"]}
          onValueChange={([next]) => next && change({ enabled: next === "collage" })}
          className="grid w-full grid-cols-2"
        >
          <ToggleGroupItem value="photo" variant="outline" className={cn("h-16 text-xl", chosen)}>
            One photo
          </ToggleGroupItem>
          <ToggleGroupItem value="collage" variant="outline" className={cn("h-16 text-xl", chosen)}>
            Collage
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-0.5">
            <span className="text-base text-muted-foreground">Photos</span>
            <ToggleGroup
              aria-label="Photos"
              value={[String(collage.photos)]}
              onValueChange={([next]) => next && change({ photos: Number(next) })}
              className="grid w-full grid-cols-3"
            >
              {["2", "3", "4"].map((count) => (
                <ToggleGroupItem
                  key={count}
                  value={count}
                  variant="outline"
                  className={cn("h-16 text-xl", chosen)}
                >
                  {count}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <Choice
            name="Frame design"
            value={collage.design}
            options={DESIGNS}
            onChange={(design) => change({ design })}
          />
        </div>
        <SliderRow
          name="Border (mm)"
          value={collage.border}
          min={0}
          max={8}
          step={1}
          whole
          onChange={(border) => change({ border })}
        />
        <ColorField
          value={collage.color}
          quick={FRAME_COLORS}
          chosen={chosen}
          onChange={(color) => change({ color })}
        />
      </div>
      <div className="grid justify-items-center gap-3">
        <Sample collage={collage} title={title} font={font} photoId={photoId} />
        <p className="text-center text-base text-muted-foreground">
          One 4x6 inch print, cut down the middle into two strips. The title comes from the Event
          tab.
        </p>
      </div>
    </div>
  );
}
