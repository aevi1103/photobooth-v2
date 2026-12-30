import type { Link } from "../types/link";
import { hash } from "./secrets";

export type LinkState = "gone" | "expired" | "new" | "open" | "taken";

/** `device` is the secret in this browser's cookie. */
export function linkState(
  link: Link | null,
  device: string | undefined,
  now = Date.now(),
): LinkState {
  if (!link) return "gone";
  if (Date.parse(link.expires_at) <= now) return "expired";
  if (!link.one_time) return "open";
  if (!link.device_hash) return "new";
  return device && hash(device) === link.device_hash ? "open" : "taken";
}
