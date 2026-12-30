import { Choice, names } from "@/components/choice";
import { ColorField } from "@/components/color-field";
import { ToggleChoice } from "@/components/toggle-choice";
import { QUICK_COLORS } from "@/lib/color";
import { BODY_FONTS, DEFAULT_COLORS, FONTS, MODES, RADII, TEXT_SIZES } from "../constants/theme";
import { fontFamily } from "../lib/theme";
import type { Theme } from "../types/theme";
import { ThemeSample } from "./theme-sample";

const RADIUS_NAMES = names(RADII);
const SIZE_NAMES = names(TEXT_SIZES);

type Props = {
  theme: Theme;
  title: string;
  details: string;
  onChange: (theme: Theme) => void;
};

export function ThemePanel({ theme, title, details, onChange }: Props) {
  const change = (part: Partial<Theme>) => onChange({ ...theme, ...part });
  return (
    <div className="grid grid-cols-[3fr_2fr] items-start gap-6 p-1">
      <div className="grid gap-4">
        <ToggleChoice
          name="Mode"
          value={theme.mode}
          options={MODES}
          className="grid-cols-2"
          onChange={(mode) => change({ mode })}
        />
        <ColorField
          value={theme.color}
          defaultColor={DEFAULT_COLORS[theme.mode]}
          quickColors={QUICK_COLORS}
          onChange={(color) => change({ color })}
        />
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <Choice
            name="Heading font"
            value={theme.heading_font}
            options={FONTS}
            fontOf={fontFamily}
            onChange={(heading_font) => change({ heading_font })}
          />
          <Choice
            name="Text font"
            value={theme.body_font}
            options={BODY_FONTS}
            fontOf={(font) => fontFamily(font)}
            onChange={(body_font) => change({ body_font })}
          />
          <Choice
            name="Corners"
            value={theme.radius}
            options={RADIUS_NAMES}
            onChange={(radius) => change({ radius })}
          />
          <Choice
            name="Guest text size"
            value={theme.text_size}
            options={SIZE_NAMES}
            onChange={(text_size) => change({ text_size })}
          />
        </div>
      </div>
      <div className="grid gap-3">
        <ThemeSample title={title} details={details} />
        <p className="text-base text-muted-foreground">
          You see the theme here at once. Guests get it after Save. Fonts and text size change only
          what guests see.
        </p>
      </div>
    </div>
  );
}
