import { DEFAULT_COLLAGE } from "@/features/collage/constants/collage";
import { DEFAULT_THEME } from "@/features/theme/constants/theme";
import type { GuestSettings } from "../types/guest-settings";

export const DEFAULT_SETTINGS: GuestSettings = {
  brightness: 0,
  countdown: 3,
  orientation: "landscape",
  collage: DEFAULT_COLLAGE,
  filters: [],
  hidden: [],
  default_filter: "none",
  event: { id: null, title: "", details: "", image: null },
  theme: DEFAULT_THEME,
};
