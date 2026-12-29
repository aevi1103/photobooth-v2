import type { DESIGNS } from "../constants/collage";

export type Collage = {
  enabled: boolean;
  photos: number;
  design: keyof typeof DESIGNS;
  border: number;
  color: string;
  background: string | null;
};
