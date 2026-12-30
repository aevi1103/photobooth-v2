import type { GalleryPhoto } from "@photobooth/photos/types";
import type { OnlinePhoto } from "../types/link";

const ADDRESS_SECONDS = 6 * 60 * 60;

/** Photo addresses work for a while without the link, but never after it expires. */
export const secondsToSign = (expiresAt: string, now = Date.now()) =>
  Math.max(1, Math.min(ADDRESS_SECONDS, Math.floor((Date.parse(expiresAt) - now) / 1000)));

export const fileNames = (id: string) => [`${id}.jpg`, `${id}-small.jpg`];

export const isFileName = (name: unknown): name is string =>
  typeof name === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}(-small)?\.jpg$/.test(name);

export function galleryPhoto(
  { id, kind, width, height }: OnlinePhoto,
  addresses: Map<string, string>,
): GalleryPhoto {
  const [full, thumbnail] = fileNames(id).map((name) => addresses.get(name) ?? "");
  const name = kind === "collage" ? "Collage" : "Photo";
  const download = `${full}&download=1`;
  return { id, name, label: name, width, height, thumbnail, full, download };
}
