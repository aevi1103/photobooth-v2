import { ImagePicker } from "@/components/image-picker";
import { SliderRow } from "@/components/slider-row";
import { uploadFrame } from "../services/upload-frame";
import type { Frame } from "../types/collage";

type Props = {
  frame: Frame | null;
  onChange: (frame: Frame | null) => void;
  onSignedOut: () => void;
};

export function CollageFrame({ frame, onChange, onSignedOut }: Props) {
  return (
    <div className="grid gap-3">
      <ImagePicker
        image={frame?.image ?? null}
        upload={uploadFrame}
        onChange={(image, boxes = 1) => onChange(image ? { image, boxes, photos: boxes } : null)}
        onSignedOut={onSignedOut}
      />
      {frame && (
        <p role="status" className="text-lg">
          {frame.boxes === 1 ? "1 photo box found" : `${frame.boxes} photo boxes found`}
        </p>
      )}
      {frame && frame.boxes > 1 && (
        <SliderRow
          name="Photos"
          value={frame.photos}
          min={1}
          max={frame.boxes}
          step={1}
          whole
          onChange={(photos) => onChange({ ...frame, photos: Math.max(1, photos) })}
        />
      )}
      <p className="text-base text-muted-foreground">
        A 4x6 inch portrait design with transparent or white boxes for the photos. The edges of
        other shapes are cut off. With fewer photos than boxes, the photos repeat.
      </p>
    </div>
  );
}
