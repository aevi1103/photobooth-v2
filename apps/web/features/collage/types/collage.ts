import type { Theme } from "@/features/theme/types/theme";
import type { DESIGNS } from "../constants/collage";

export type Font = Theme["heading_font"];

export type TextLine = { text: string; font: Font; largest: number; scale: number };

export type Texts = { above: TextLine[]; below: TextLine[] };

export type FrameOrientation = "auto" | "portrait" | "landscape";

export type Frame = {
  image: string;
  boxes: number;
  photos: number;
  orientation: FrameOrientation;
};

export type Mode = "photo" | "collage" | "frame";

export type Collage = {
  enabled: boolean;
  polaroid: boolean;
  polaroid_color: string;
  photos: number;
  full: boolean;
  columns: number;
  design: keyof typeof DESIGNS;
  border: number;
  gap: number;
  title: string;
  title_font: "theme" | Font;
  title_on_top: boolean;
  subtitle: string;
  subtitle_font: Font;
  text_size: number;
  color: string;
  background: string | null;
  framed: boolean;
  frame: Frame | null;
};
