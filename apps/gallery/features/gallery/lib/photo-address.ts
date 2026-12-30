import type { GalleryPhoto } from "@photobooth/photos/types";
import type { OnlinePhoto } from "../types/link";

const ADDRESS_SECONDS = 6 * 60 * 60;

/** Photo addresses work for a while without the link, but never after it expires. */
export const secondsToSign = (expiresAt: string, now = Date.now()) =>
  Math.max(1, Math.min(ADDRESS_SECONDS, Math.floor((Date.parse(expiresAt) - now) / 1000)));

export const fileNames = (id: string) => [`${id}.jpg`, `${id}-small.jpg`];

/** Null if a file is missing. */
export function galleryPhoto(
  { id, kind, width, height }: OnlinePhoto,
  addresses: Map<string | null, string | null>,
): GalleryPhoto | null {
  const [full, thumbnail] = fileNames(id).map((name) => addresses.get(name));
  if (!full || !thumbnail) return null;
  const name = kind === "collage" ? "Collage" : "Photo";
  const download = `${full}&download=${name.toLowerCase()}-${id}.jpg`;
  return { id, name, label: name, width, height, thumbnail, full, download };
}
