import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";
import { FONTS } from "@/features/theme/constants/theme";
import { fontFamily } from "@/features/theme/lib/theme";
import { DEFAULT_COLLAGE, TEXT_SIZES } from "../constants/collage";
import { modeOf } from "../lib/collage";
import type { Collage, Font } from "../types/collage";
import { TextField } from "./text-field";

const PLACES = { below: "Text below photos", top: "Title on top" };
const TITLE_FONTS = { theme: "Theme font", ...FONTS };

type Props = {
  collage: Collage;
  title: string;
  font: Font;
  onChange: (part: Partial<Collage>) => void;
};

export function CollageText({ collage, title, font, onChange }: Props) {
  const single = modeOf(collage) === "photo";
  return (
    <>
      {!single && (
        <>
          <ToggleChoice
            name="Text"
            value={collage.title_on_top ? "top" : "below"}
            options={PLACES}
            className="grid-cols-2"
            onChange={(place) => onChange({ title_on_top: place === "top" })}
          />
          <TextField
            name="Title"
            value={collage.title}
            placeholder={title}
            maxLength={60}
            font={collage.title_font}
            fonts={TITLE_FONTS}
            fontOf={(name) => fontFamily(name === "theme" ? font : name)}
            onChange={(text) => onChange({ title: text })}
            onFont={(title_font) => onChange({ title_font })}
          />
        </>
      )}
      <TextField
        name={single ? "Caption" : "Subtitle"}
        value={collage.subtitle}
        placeholder={single ? collage.title || title : undefined}
        maxLength={80}
        font={collage.subtitle_font}
        fonts={FONTS}
        fontOf={fontFamily}
        onChange={(subtitle) => onChange({ subtitle })}
        onFont={(subtitle_font) => onChange({ subtitle_font })}
      />
      <SliderRow
        name="Text size (%)"
        value={collage.text_size}
        {...TEXT_SIZES}
        onChange={(size) => onChange({ text_size: size || DEFAULT_COLLAGE.text_size })}
      />
    </>
  );
}
