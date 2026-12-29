import { Choice } from "@/components/choice";
import { ColorField } from "@/components/color-field";
import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";
import { QUICK_COLORS } from "@/lib/color";
import { DESIGNS } from "../constants/collage";
import type { Collage } from "../types/collage";
import { CollageSample } from "./collage-sample";

const FRAME_COLORS = { White: "#ffffff", Black: "#000000", ...QUICK_COLORS };
const GUESTS_GET = { photo: "One photo", collage: "Collage" };
const PHOTO_COUNTS = { 2: "2", 3: "3", 4: "4" } as Record<string, string>;

type Props = {
  collage: Collage;
  title: string;
  font: string;
  photoId: string | undefined;
  onChange: (collage: Collage) => void;
};

export function CollagePanel({ collage, title, font, photoId, onChange }: Props) {
  const change = (part: Partial<Collage>) => onChange({ ...collage, ...part });
  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-4">
        <ToggleChoice
          name="Guests get"
          value={collage.enabled ? "collage" : "photo"}
          options={GUESTS_GET}
          className="grid-cols-2"
          onChange={(choice) => change({ enabled: choice === "collage" })}
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-0.5">
            <span className="text-base text-muted-foreground">Photos</span>
            <ToggleChoice
              name="Photos"
              value={String(collage.photos)}
              options={PHOTO_COUNTS}
              className="grid-cols-3"
              onChange={(count) => change({ photos: Number(count) })}
            />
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
          quickColors={FRAME_COLORS}
          onChange={(color) => change({ color })}
        />
      </div>
      <div className="grid justify-items-center gap-3">
        <CollageSample collage={collage} title={title} font={font} photoId={photoId} />
        <p className="text-center text-base text-muted-foreground">
          One 4x6 inch print, cut down the middle into two strips. The title comes from the Event
          tab.
        </p>
      </div>
    </div>
  );
}
