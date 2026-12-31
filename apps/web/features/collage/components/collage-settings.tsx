import type { ComponentProps } from "react";
import { ColorField } from "@/components/color-field";
import { ToggleChoice } from "@/components/toggle-choice";
import { FRAME_COLORS } from "../constants/collage";
import { modeOf } from "../lib/collage";
import { CollageLayout } from "./collage-layout";
import { CollageLook } from "./collage-look";
import { CollageText } from "./collage-text";

const PHOTO_STYLES = { plain: "Plain", polaroid: "Polaroid" };

export function CollageSettings(props: ComponentProps<typeof CollageLook>) {
  const { collage, title, font, onChange } = props;
  if (modeOf(collage) === "collage") {
    return (
      <>
        <CollageLayout collage={collage} onChange={onChange} />
        <CollageLook {...props} />
      </>
    );
  }
  return (
    <>
      <ToggleChoice
        name="Photo style"
        value={collage.polaroid ? "polaroid" : "plain"}
        options={PHOTO_STYLES}
        className="grid-cols-2"
        onChange={(style) => onChange({ polaroid: style === "polaroid" })}
      />
      {collage.polaroid && (
        <>
          <CollageText collage={collage} title={title} font={font} onChange={onChange} />
          <ColorField
            value={collage.polaroid_color}
            quickColors={FRAME_COLORS}
            onChange={(polaroid_color) => onChange({ polaroid_color })}
          />
        </>
      )}
    </>
  );
}
