import { useId } from "react";
import { HexColorPicker } from "react-colorful";
import { ColorCode } from "@/components/color-code";
import { QuickColors } from "@/components/quick-colors";

type Props = {
  value: string;
  defaultColor?: string;
  quickColors: Record<string, string>;
  onChange: (color: string) => void;
};

export function ColorField({ value, defaultColor, quickColors, onChange }: Props) {
  const id = useId();
  const color = value === "default" && defaultColor ? defaultColor : value;
  return (
    <fieldset
      aria-label="Color"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(22rem,1.5fr)] gap-3"
    >
      <div className="row-span-2 px-3">
        <HexColorPicker
          color={color}
          onChange={onChange}
          className="h-70! w-full! gap-3 [&_.react-colorful\_\_hue]:h-12! [&_.react-colorful\_\_hue]:rounded-lg! [&_.react-colorful\_\_pointer]:size-8! [&_.react-colorful\_\_saturation]:rounded-lg! [&_.react-colorful\_\_saturation]:border-b-0!"
        />
      </div>
      <QuickColors
        value={value}
        colors={quickColors}
        hasDefault={Boolean(defaultColor)}
        onChange={onChange}
      />
      <ColorCode color={color} errorId={`${id}-error`} onChange={onChange} />
    </fieldset>
  );
}
