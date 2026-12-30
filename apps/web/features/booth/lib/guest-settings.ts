import type { GuestSettings } from "../types/guest-settings";

/** Only what guests may see, without the camera's own settings. */
export function guestSettings(settings: GuestSettings): GuestSettings {
  const { brightness, countdown, orientation, collage, event, theme } = settings;
  const { filters, hidden, default_filter } = settings;
  const look = { brightness, filters, hidden, default_filter };
  return { ...look, countdown, orientation, collage, event, theme };
}
