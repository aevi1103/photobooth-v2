import { ColorField } from "@/components/color-field";
import { ImagePicker } from "@/components/image-picker";
import { QUICK_COLORS } from "@/lib/color";
import type { Collage } from "../types/collage";

const FRAME_COLORS = { White: "#ffffff", Black: "#000000", ...QUICK_COLORS };

type Props = {
  collage: Collage;
  onPhoto: boolean;
  onChange: (part: Partial<Collage>) => void;
  onSignedOut: () => void;
};

export function CollageBackground({ collage, onPhoto, onChange, onSignedOut }: Props) {
  if (!onPhoto) {
    return (
      <ColorField
        value={collage.color}
        quickColors={FRAME_COLORS}
        onChange={(color) => onChange({ color })}
      />
    );
  }
  return (
    <div className="grid gap-3">
      <ImagePicker
        image={collage.background}
        large
        onChange={(background) => onChange({ background })}
        onSignedOut={onSignedOut}
      />
      <p className="text-base text-muted-foreground">
        The photo fills each strip, behind the guests' photos. A tall photo fits best: the sides of
        a wide one are cut off.
      </p>
    </div>
  );
}
