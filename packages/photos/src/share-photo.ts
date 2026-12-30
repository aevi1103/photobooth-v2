import type { GalleryPhoto } from "./types";

export const fileName = ({ name, id }: GalleryPhoto) => `${name.toLowerCase()}-${id}.jpg`;

const jpeg = (content: BlobPart, name: string) => new File([content], name, { type: "image/jpeg" });

/** False on Raspberry Pi OS: Chromium has no share menu on Linux. */
export const canSharePhotos = () =>
  Boolean(navigator.canShare?.({ files: [jpeg("", "photo.jpg")] }));

/** Downloads the photo instead if the share menu does not open. */
export async function sharePhoto(photo: GalleryPhoto) {
  try {
    const response = await fetch(photo.full);
    if (!response.ok) throw new Error(`photo: ${response.status}`);
    await navigator.share({ files: [jpeg(await response.blob(), fileName(photo))] });
  } catch (error) {
    const closedByUser = error instanceof DOMException && error.name === "AbortError";
    if (closedByUser) return;
    const link = document.createElement("a");
    link.href = photo.download ?? photo.full;
    link.download = fileName(photo);
    link.click();
  }
}
