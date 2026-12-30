import type { GalleryPhoto } from "@photobooth/photos/types";
import { rows } from "@/lib/db";
import { signedAddresses } from "@/lib/files";
import { fileNames, galleryPhoto, secondsToSign } from "../lib/photo-address";
import type { Link, OnlinePhoto } from "../types/link";

const photosOf = ({ event_id, photo_id }: Link) =>
  rows<OnlinePhoto>(
    `select * from photos
     where id = $1 or ($1::uuid is null and event_id = $2 and in_gallery)
     order by created_at desc, id`,
    [photo_id, event_id],
  );

export async function loadPhotos(link: Link): Promise<GalleryPhoto[]> {
  const photos = await photosOf(link);
  const names = photos.flatMap(({ id }) => fileNames(id));
  const addresses = await signedAddresses(names, secondsToSign(link.expires_at));
  return photos.map((photo) => galleryPhoto(photo, addresses));
}
