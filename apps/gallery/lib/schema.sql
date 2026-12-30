-- The online copy of shared photos: the records. The files are in Vercel Blob.
-- Runs before every build, see prepare-db.mjs, so each statement must be safe to repeat.

select pg_advisory_xact_lock(1); -- two builds at once would clash

create table if not exists events (
  id uuid primary key,
  name text not null
);

create table if not exists links (
  id uuid primary key,
  token_hash text not null unique, -- the link itself is not stored
  event_id uuid references events,
  photo_id uuid, -- no reference: the link is made before its photo is uploaded
  one_time boolean not null,
  expires_at timestamptz not null,
  opened_at timestamptz,
  device_hash text, -- the first device that opened a one-time link
  check (num_nonnulls(event_id, photo_id) = 1)
);
-- a guest's link: how long it lasts once it has shown the photo
alter table links add column if not exists open_hours integer;
create index if not exists links_event_id on links (event_id);

create table if not exists photos (
  id uuid primary key,
  event_id uuid references events,
  created_at timestamptz not null,
  kind text not null,
  filter text,
  width integer not null,
  height integer not null,
  in_gallery boolean not null, -- visible to whoever has the event's link
  by_hand boolean not null -- uploaded by staff: kept without a link
);
create index if not exists photos_event_id on photos (event_id, created_at desc);
