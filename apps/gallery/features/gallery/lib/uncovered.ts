import type { Link, OnlinePhoto } from "../types/link";

type WorkingLink = Pick<Link, "event_id" | "photo_id">;

/** The photos that no working link shows and that staff did not upload by hand. */
export function uncovered(photos: OnlinePhoto[], links: WorkingLink[]) {
  const events = new Set(links.map((link) => link.event_id).filter(Boolean));
  const single = new Set(links.map((link) => link.photo_id).filter(Boolean));
  return photos.filter(
    ({ id, event_id, in_gallery, by_hand }) =>
      !by_hand && !single.has(id) && !(in_gallery && events.has(event_id)),
  );
}
