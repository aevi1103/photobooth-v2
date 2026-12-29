import type { Collage } from "@/lib/collage";
import type { BoothLook } from "@/lib/look";
import type { Theme } from "@/lib/theme";

type Exposure = { shutter: string; aperture: string; iso: string };
export type BoothEvent = { title: string; details: string; image: string | null };
/** What the guest screens need. */
export type GuestSettings = BoothLook & {
  countdown: number;
  collage: Collage;
  event: BoothEvent;
  theme: Theme;
};
export type BoothSettings = GuestSettings & { exposure: Exposure };
export type Choices = Record<keyof Exposure, string[]>;
