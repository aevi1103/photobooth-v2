import type { Collage } from "@/features/collage/types/collage";
import type { BoothEvent } from "@/features/event/types/event";
import type { BoothLook } from "@/features/filters/types/look";
import type { Theme } from "@/features/theme/types/theme";
import type { Orientation } from "@/lib/orientation";

export type GuestSettings = BoothLook & {
  countdown: number;
  orientation: Orientation;
  collage: Collage;
  event: BoothEvent;
  theme: Theme;
};
