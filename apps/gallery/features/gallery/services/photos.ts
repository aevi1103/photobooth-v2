import type { GalleryPhoto } from "@photobooth/photos/types";
import { allRows, supabase } from "@/lib/supabase";
import { fileNames, galleryPhoto, secondsToSign } from "../lib/photo-address";
import type { Link, OnlinePhoto } from "../types/link";

const SIGN_AT_ONCE = 500;

async function photosOf({ event_id, photo_id }: Link) {
  return allRows<OnlinePhoto>((from, to) => {
    const photos = supabase().from("photos").select("*");
    const linked = photo_id
      ? photos.eq("id", photo_id)
      : photos.eq("event_id", event_id).eq("in_gallery", true);
    return linked.order("created_at", { ascending: false }).order("id").range(from, to);
  });
}

async function signedAddresses(names: string[], seconds: number) {
  const parts = [];
  for (let i = 0; i < names.length; i += SIGN_AT_ONCE) parts.push(names.slice(i, i + SIGN_AT_ONCE));
  const signed = await Promise.all(
    parts.map(async (part) => {
      const { data, error } = await supabase()
        .storage.from("photos")
        .createSignedUrls(part, seconds);
      if (error) throw error;
      return data;
    }),
  );
  return new Map(signed.flat().map(({ path, signedUrl }) => [path, signedUrl]));
}

export async function loadPhotos(link: Link): Promise<GalleryPhoto[]> {
  const photos = await photosOf(link);
  const names = photos.flatMap(({ id }) => fileNames(id));
  const addresses = await signedAddresses(names, secondsToSign(link.expires_at));
  return photos.map((photo) => galleryPhoto(photo, addresses)).filter((photo) => photo !== null);
}
