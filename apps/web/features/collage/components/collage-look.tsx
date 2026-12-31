import { useState } from "react";
import { Choice } from "@/components/choice";
import type { Orientation } from "@/lib/orientation";
import { DESIGNS } from "../constants/collage";
import { collageTexts } from "../lib/texts";
import type { Collage, Font } from "../types/collage";
import { CollageBackground } from "./collage-background";
import { CollageGrid } from "./collage-grid";
import { CollageSpacing } from "./collage-spacing";
import { CollageText } from "./collage-text";

const BACKGROUNDS = { color: "Color", photo: "Photo" };

type Props = {
  collage: Collage;
  title: string;
  font: Font;
  orientation: Orientation;
  onChange: (part: Partial<Collage>) => void;
  onSignedOut: () => void;
};

export function CollageLook(props: Props) {
  const { collage, title, font, orientation, onChange, onSignedOut } = props;
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const onPhoto = choosingPhoto || collage.background !== null;
  return (
    <>
      <div className="grid auto-cols-fr grid-flow-col gap-3">
        {collage.full && (
          <CollageGrid
            collage={collage}
            texts={collageTexts(collage, title, font)}
            orientation={orientation}
            onChange={onChange}
          />
        )}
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
      <CollageSpacing collage={collage} onChange={onChange} />
      <CollageText collage={collage} title={title} font={font} onChange={onChange} />
      <CollageBackground
        collage={collage}
        onPhoto={onPhoto}
        onChange={onChange}
        onSignedOut={onSignedOut}
      />
    </>
  );
}
