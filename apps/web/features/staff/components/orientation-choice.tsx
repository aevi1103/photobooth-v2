import { ToggleChoice } from "@/components/toggle-choice";
import { isUpright, type Orientation } from "@/lib/orientation";

const SHAPES = { landscape: "Landscape", portrait: "Portrait" };
const MOUNTS = {
  portrait: "Level",
  "portrait-left": "On its left side",
  "portrait-right": "On its right side",
};

type Props = { orientation: Orientation; onChange: (orientation: Orientation) => void };

export function OrientationChoice({ orientation, onChange }: Props) {
  const upright = isUpright(orientation);
  return (
    <div className="grid content-start gap-3">
      <ToggleChoice
        name="Photo orientation"
        value={upright ? "portrait" : "landscape"}
        options={SHAPES}
        className="grid-cols-2"
        onChange={(shape) => onChange(shape)}
      />
      {upright && (
        <>
          <span className="text-base text-muted-foreground">How the camera is mounted</span>
          <ToggleChoice
            name="Camera mount"
            value={orientation}
            options={MOUNTS}
            className="grid-cols-1"
            onChange={(mount) => onChange(mount)}
          />
          <p className="text-base text-muted-foreground">
            {orientation === "portrait"
              ? "Photos show the upright middle of the picture. Fewer people fit side by side."
              : "If the live picture is upside down, choose the other side."}{" "}
            Collage strips cut off the top and bottom of upright photos.
          </p>
        </>
      )}
    </div>
  );
}
