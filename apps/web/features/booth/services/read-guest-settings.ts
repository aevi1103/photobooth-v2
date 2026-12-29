import { connection } from "next/server";
import { cache } from "react";
import { callCamera } from "@/lib/camera-client";
import { DEFAULT_SETTINGS } from "../constants/default-settings";
import { guestSettings } from "../lib/guest-settings";
import type { GuestSettings } from "../types/guest-settings";

const PAGE_WAIT_MS = 2_000;

export const readGuestSettings = cache(async (): Promise<GuestSettings> => {
  await connection();
  const response = await callCamera("/settings", { signal: AbortSignal.timeout(PAGE_WAIT_MS) });
  const body = response.ok ? await response.json().catch(() => null) : null;
  return body ? guestSettings(body.settings) : DEFAULT_SETTINGS;
});
