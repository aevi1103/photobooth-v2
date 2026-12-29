import type { BoothLook } from "@/lib/look";

type Exposure = { shutter: string; aperture: string; iso: string };
export type BoothSettings = BoothLook & { exposure: Exposure };
export type Choices = Record<keyof Exposure, string[]>;
