import { rows } from "@/lib/db";
import { uncovered } from "../lib/uncovered";
import type { Link, OnlinePhoto } from "../types/link";
import { deletePhotos } from "./online-copy";

const DELETE_AT_ONCE = 100;
const KEEP_EXPIRED_DAYS = 30; // so that an old link says that it expired

/** Deletes online copies that nobody can see any more. The booth keeps the originals. */
export async function cleanUp() {
  await rows("delete from links where expires_at < now() - make_interval(days => $1)", [
    KEEP_EXPIRED_DAYS,
  ]);
  // Photos first: a photo that is shared between the two reads is then not in the list yet, or its link is.
  const photos = await rows<OnlinePhoto>("select * from photos");
  const links = await rows<Pick<Link, "event_id" | "photo_id">>(
    "select event_id, photo_id from links where expires_at > now()",
  );
  const ids = uncovered(photos, links).map(({ id }) => id);
  for (let i = 0; i < ids.length; i += DELETE_AT_ONCE) {
    await deletePhotos(ids.slice(i, i + DELETE_AT_ONCE));
  }
  return ids.length;
}
