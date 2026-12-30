import { useState } from "react";
import { Choice } from "@/components/choice";
import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";
import { DESIGNS } from "../constants/collage";
import type { Collage } from "../types/collage";
import { CollageBackground } from "./collage-background";

const BACKGROUNDS = { color: "Color", photo: "Photo" };
const PHOTO_COUNTS = { 2: "2", 3: "3", 4: "4" } as Record<string, string>;

type Props = {
  collage: Collage;
  onChange: (part: Partial<Collage>) => void;
  onSignedOut: () => void;
};

export function CollageStrip({ collage, onChange, onSignedOut }: Props) {
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const onPhoto = choosingPhoto || collage.background !== null;
  return (
    <>
      <div className="grid grid-cols-[4fr_4fr_3fr] gap-3">
        <div className="grid gap-0.5">
          <span className="text-base text-muted-foreground">Photos</span>
          <ToggleChoice
            name="Photos"
            value={String(collage.photos)}
            options={PHOTO_COUNTS}
            className="grid-cols-3"
            onChange={(count) => onChange({ photos: Number(count) })}
          />
        </div>
        <Choice
          name="Frame design"
          value={collage.design}
          options={DESIGNS}
          onChange={(design) => onChange({ design })}
        />
        <Choice
          name="Background"
          value={onPhoto ? "photo" : "color"}
          options={BACKGROUNDS}
          onChange={(choice) => {
            setChoosingPhoto(choice === "photo");
            if (choice === "color") onChange({ background: null });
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
        onChange={(border) => onChange({ border })}
      />
      <CollageBackground
        collage={collage}
        onPhoto={onPhoto}
        onChange={onChange}
        onSignedOut={onSignedOut}
      />
    </>
  );
}
