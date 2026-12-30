import { rows } from "@/lib/db";
import { hash, isToken } from "../lib/secrets";
import type { Link } from "../types/link";

export async function findLink(token: string): Promise<Link | null> {
  if (!isToken(token)) return null;
  const [link] = await rows<Link>(
    `select links.id, event_id, photo_id, one_time, to_json(expires_at) as expires_at, device_hash,
       case when events.id is not null then json_build_object('name', events.name) end as event
     from links left join events on events.id = event_id
     where token_hash = $1`,
    [hash(token)],
  );
  return link ?? null;
}

/** Gives a new link to this device. One update, so only one of two devices can get it. */
export async function claimLink(token: string, device: string): Promise<{ expires: Date } | null> {
  if (!isToken(token)) return null;
  const [claimed] = await rows<{ expires: Date }>(
    `update links set device_hash = $2, opened_at = now()
     where token_hash = $1 and one_time and device_hash is null and expires_at > now()
     returning expires_at as expires`,
    [hash(token), hash(device)],
  );
  return claimed ?? null;
}

/** A guest's link expires some hours after it first shows the photo. Opening it again changes nothing. */
export async function startClock(token: string) {
  if (!isToken(token)) return;
  await rows(
    `update links set opened_at = now(), expires_at = now() + make_interval(hours => open_hours)
     where token_hash = $1 and open_hours is not null and opened_at is null and expires_at > now()
       and exists (select from photos where photos.id = links.photo_id)`,
    [hash(token)],
  );
}
