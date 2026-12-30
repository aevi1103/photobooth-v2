import { rows } from "@/lib/db";
import { deleteFiles } from "@/lib/files";
import { fileNames } from "../lib/photo-address";

const PAGE = 1000; // also in apps/camera/booth/cloud.py
const LINK = `id, event_id, photo_id, one_time, open_hours, to_json(expires_at) as expires_at, to_json(opened_at) as opened_at`;

type Row = Record<string, unknown>;

export const workingLinks = () =>
  rows(`select ${LINK} from links where expires_at > now() order by id`);

export async function addLink(link: Row) {
  const [added] = await rows(
    `insert into links (id, token_hash, event_id, photo_id, one_time, open_hours, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7) returning ${LINK}`,
    [
      link.id,
      link.token_hash,
      link.event_id,
      link.photo_id,
      link.one_time,
      link.open_hours ?? null,
      link.expires_at,
    ],
  );
  return added;
}

export const deleteLinks = (ids: string[]) =>
  rows("delete from links where id = any($1::uuid[])", [ids]);

export const saveEvent = ({ id, name }: Row) =>
  rows(
    "insert into events (id, name) values ($1, $2) on conflict (id) do update set name = excluded.name",
    [id, name],
  );

/** One page. The next one starts after its last id. */
export const photosAfter = (id: string | null) =>
  rows(
    `select id, event_id, to_json(created_at) as created_at, kind, filter, width, height, in_gallery, by_hand
     from photos where $1::uuid is null or id > $1 order by id limit ${PAGE}`,
    [id],
  );

export const savePhoto = (photo: Row) =>
  rows(
    `insert into photos (id, event_id, created_at, kind, filter, width, height, in_gallery, by_hand)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (id) do update set
       event_id = excluded.event_id, created_at = excluded.created_at, kind = excluded.kind,
       filter = excluded.filter, width = excluded.width, height = excluded.height,
       in_gallery = excluded.in_gallery, by_hand = excluded.by_hand`,
    [
      photo.id,
      photo.event_id,
      photo.created_at,
      photo.kind,
      photo.filter,
      photo.width,
      photo.height,
      photo.in_gallery,
      photo.by_hand,
    ],
  );

/** Files first: if that fails, the record is still there to try again. */
export async function deletePhotos(ids: string[]) {
  await deleteFiles(ids.flatMap(fileNames));
  await rows("delete from photos where id = any($1::uuid[])", [ids]);
}
