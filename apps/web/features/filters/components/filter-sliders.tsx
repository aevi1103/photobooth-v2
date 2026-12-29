import { SliderRow } from "@/components/slider-row";
import type { CustomFilter } from "../types/look";
import type { SliderSetting } from "../types/slider-setting";

type Props = {
  sliders: SliderSetting[];
  filter: CustomFilter;
  onChange: (part: Partial<CustomFilter>) => void;
};

const withTwoDecimals = (value: number) => Math.round(value * 100) / 100;

export function FilterSliders({ sliders, filter, onChange }: Props) {
  return sliders.map(({ key, scale = 1, ...limits }) => (
    <SliderRow
      key={key}
      {...limits}
      value={withTwoDecimals(filter[key] / scale)}
      onChange={(value) => onChange({ [key]: Math.round(value * scale) })}
    />
  ));
}
