import { SliderRow } from "@/components/slider-row";
import type { Collage } from "../types/collage";

const LIMITS = { min: 0, max: 8, step: 1, whole: true } as const;

type Props = { collage: Collage; onChange: (part: Partial<Collage>) => void };

export function CollageSpacing({ collage, onChange }: Props) {
  return (
    <>
      <SliderRow
        name="Border (mm)"
        value={collage.border}
        {...LIMITS}
        onChange={(border) => onChange({ border })}
      />
      <SliderRow
        name="Gap (mm)"
        value={collage.gap}
        {...LIMITS}
        onChange={(gap) => onChange({ gap })}
      />
    </>
  );
}
