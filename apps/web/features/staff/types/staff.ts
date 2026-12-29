import type { GuestSettings } from "@/features/booth/types/guest-settings";

type Exposure = { shutter: string; aperture: string; iso: string };
export type BoothSettings = GuestSettings & { exposure: Exposure };
export type Choices = Record<keyof Exposure, string[]>;

export type Status = {
  connected: boolean;
  model: string;
  battery: number | null;
  warnings: string[];
  free_bytes: number;
  storage_low: boolean;
  photo_count: number;
  last_error: { message: string; at: string } | null;
};
export type ServiceLog = {
  started_at: string;
  entries: { at: string; level: string; message: string }[];
};
export type Photo = {
  id: string;
  created_at: string;
  kind: "guest" | "staff" | "recovered" | "collage";
  filter: string | null;
  width: number;
  height: number;
};
