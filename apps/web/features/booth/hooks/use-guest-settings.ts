import { useState } from "react";
import { applyTheme } from "@/features/theme/lib/theme";
import { loadGuestSettings } from "../services/booth-api";
import type { GuestSettings } from "../types/guest-settings";

export function useGuestSettings(initial: GuestSettings) {
  const [settings, setSettings] = useState(initial);

  function refresh() {
    loadGuestSettings().then(
      (latest) => {
        setSettings(latest);
        applyTheme(latest.theme);
      },
      (error) => console.error(error),
    );
  }

  return { settings, refresh };
}
