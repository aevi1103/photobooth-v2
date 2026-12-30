import type { GuestSettings } from "../types/guest-settings";

export async function loadGuestSettings(): Promise<GuestSettings> {
  const response = await fetch("/api/look");
  if (!response.ok) throw new Error(`look: ${response.status}`);
  return response.json();
}

/** Whether there is a photo. The camera service never takes a second one for the same id. */
export function capturePhoto(id: string): Promise<boolean> {
  return fetch("/api/capture", { method: "POST", body: JSON.stringify({ id }) }).then(
    (response) => response.ok,
    () => false,
  );
}

export async function uploadJpeg(path: string, jpeg: Blob) {
  for (let tries = 1; tries <= 3; tries++) {
    try {
      const response = await fetch(path, { method: "PUT", body: jpeg });
      if (response.ok) return;
      console.error(`save ${path}: ${response.status}`);
    } catch (error) {
      console.error(`save ${path}:`, error);
    }
  }
}

/** Where the guest finds the photo online. Null without internet, and if it cannot be shared. */
export async function loadGuestLink(id: string): Promise<string | null> {
  const response = await fetch(`/api/photos/${id}/guest-link`, { method: "POST" });
  if (!response.ok) throw new Error(`guest link: ${response.status}`);
  return (await response.json()).url;
}
