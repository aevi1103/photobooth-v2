import { allRows, supabase } from "@/lib/supabase";
import { fileNames } from "../lib/photo-address";
import { uncovered } from "../lib/uncovered";
import type { Link, OnlinePhoto } from "../types/link";

const DELETE_AT_ONCE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_EXPIRED_DAYS = 30; // so that an old link says that it expired

async function deleteOldLinks() {
  const before = new Date(Date.now() - KEEP_EXPIRED_DAYS * DAY_MS).toISOString();
  const { error } = await supabase().from("links").delete().lt("expires_at", before);
  if (error) throw error;
}

async function deletePhotos(ids: string[]) {
  const files = await supabase().storage.from("photos").remove(ids.flatMap(fileNames));
  if (files.error) throw files.error;
  const rows = await supabase().from("photos").delete().in("id", ids);
  if (rows.error) throw rows.error;
}

/** Deletes online copies that nobody can see any more. The booth keeps the originals. */
export async function cleanUp() {
  await deleteOldLinks();
  // Photos first: a photo that is shared between the two reads is then not in the list yet, or its link is.
  const photos = await allRows<OnlinePhoto>((from, to) =>
    supabase().from("photos").select("*").order("id").range(from, to),
  );
  const links = await allRows<Pick<Link, "event_id" | "photo_id">>((from, to) =>
    supabase()
      .from("links")
      .select("event_id,photo_id")
      .gt("expires_at", new Date().toISOString())
      .order("id")
      .range(from, to),
  );
  const ids = uncovered(photos, links).map(({ id }) => id);
  for (let i = 0; i < ids.length; i += DELETE_AT_ONCE) {
    await deletePhotos(ids.slice(i, i + DELETE_AT_ONCE));
  }
  return ids.length;
}
