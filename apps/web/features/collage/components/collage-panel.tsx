import { useState } from "react";
import { Choice } from "@/components/choice";
import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";
import { DESIGNS } from "../constants/collage";
import type { Collage } from "../types/collage";
import { CollageBackground } from "./collage-background";
import { CollageSample } from "./collage-sample";

const BACKGROUNDS = { color: "Color", photo: "Photo" };
const GUESTS_GET = { photo: "One photo", collage: "Collage" };
const PHOTO_COUNTS = { 2: "2", 3: "3", 4: "4" } as Record<string, string>;

type Props = {
  collage: Collage;
  title: string;
  font: string;
  photoId: string | undefined;
  onChange: (collage: Collage) => void;
  onSignedOut: () => void;
};

export function CollagePanel({ collage, title, font, photoId, onChange, onSignedOut }: Props) {
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const onPhoto = choosingPhoto || collage.background !== null;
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
        <div className="grid grid-cols-[4fr_4fr_3fr] gap-3">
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
          <Choice
            name="Background"
            value={onPhoto ? "photo" : "color"}
            options={BACKGROUNDS}
            onChange={(choice) => {
              setChoosingPhoto(choice === "photo");
              if (choice === "color") change({ background: null });
            }}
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
        <CollageBackground
          collage={collage}
          onPhoto={onPhoto}
          onChange={change}
          onSignedOut={onSignedOut}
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
