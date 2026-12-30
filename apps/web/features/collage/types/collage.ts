import type { DESIGNS } from "../constants/collage";

export type Frame = { image: string; boxes: number; photos: number };

export type Mode = "photo" | "collage" | "frame";

export type Collage = {
  enabled: boolean;
  photos: number;
  design: keyof typeof DESIGNS;
  border: number;
  color: string;
  background: string | null;
  framed: boolean;
  frame: Frame | null;
};
