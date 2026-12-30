import type { GalleryPhoto } from "@photobooth/photos/types";
import type { Photo } from "../types/photo";

export const thumbnailPath = ({ id, filter }: Photo) =>
  `/api/staff/photos/${id}/thumbnail?${filter ?? ""}`;

/** The photo as the guest left it. A collage already has its filter in the original. */
const photoPath = ({ id, kind, filter }: Photo) =>
  filter && kind !== "collage" ? `/api/staff/photos/${id}/filtered` : `/api/photos/${id}/original`;

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export function galleryPhoto(photo: Photo): GalleryPhoto {
  const { id, kind, width, height, created_at } = photo;
  const name = kind === "collage" ? "Collage" : "Photo";
  return {
    id,
    name,
    label: `${name} taken at ${formatDateTime(created_at)}`,
    width,
    height,
    thumbnail: thumbnailPath(photo),
    full: photoPath(photo),
  };
}
