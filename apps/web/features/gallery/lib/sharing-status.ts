import type { Sharing } from "../types/sharing";

const count = (sharing: Sharing, state: string) =>
  Object.values(sharing.photos).filter((other) => other === state).length;

export function sharingStatus(sharing: Sharing) {
  if (!sharing.configured) return "Sharing is not set up";
  const uploaded = count(sharing, "uploaded");
  const total = uploaded + count(sharing, "waiting");
  const progress = total ? ` · ${uploaded} of ${total} shared photos uploaded` : "";
  return `${sharing.online ? "Online" : "Offline"}${progress}`;
}

/** Why links cannot be made or turned off now. */
export function whyNotShare({ configured, online }: Sharing) {
  if (!configured) return "Sharing is not set up. See the README.";
  return online ? null : "Sharing needs the internet.";
}
