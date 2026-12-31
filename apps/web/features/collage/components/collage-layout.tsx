import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";
import { MAX_PHOTOS } from "../constants/collage";
import type { Collage } from "../types/collage";

const PRINTS = { strip: "2 strips", full: "Full 4x6" };

type Props = { collage: Collage; onChange: (part: Partial<Collage>) => void };

export function CollageLayout({ collage, onChange }: Props) {
  const print = collage.full ? "full" : "strip";
  return (
    <>
      <ToggleChoice
        name="Print"
        value={print}
        options={PRINTS}
        className="grid-cols-2"
        onChange={(next) =>
          onChange({
            full: next === "full",
            photos: Math.min(collage.photos, MAX_PHOTOS[next]),
            columns: 0,
          })
        }
      />
      <SliderRow
        name="Photos"
        value={collage.photos}
        min={2}
        max={MAX_PHOTOS[print]}
        step={1}
        whole
        onChange={(photos) => onChange({ photos: Math.max(2, photos), columns: 0 })}
      />
    </>
  );
}
