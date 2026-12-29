import type { GuestSettings } from "../types/guest-settings";

/** Only what guests may see, without the camera's own settings. */
export function guestSettings(settings: GuestSettings): GuestSettings {
  const { brightness, countdown, collage, filters, hidden, default_filter, event, theme } =
    settings;
  return { brightness, countdown, collage, filters, hidden, default_filter, event, theme };
}
