-- The online copy of shared photos. Only the booth and the gallery's server read or write it, with the secret key.
-- Row level security is on without policies, so the publishable key reaches nothing.

create table public.events (
  id uuid primary key,
  name text not null
);

create table public.links (
  id uuid primary key,
  token_hash text not null unique, -- the link itself is not stored
  event_id uuid references public.events,
  photo_id uuid, -- no reference: the link is made before its photo is uploaded
  one_time boolean not null,
  expires_at timestamptz not null,
  opened_at timestamptz,
  device_hash text, -- the first device that opened a one-time link
  check (num_nonnulls(event_id, photo_id) = 1)
);
create index links_event_id on public.links (event_id);

create table public.photos (
  id uuid primary key,
  event_id uuid references public.events,
  created_at timestamptz not null,
  kind text not null,
  filter text,
  width integer not null,
  height integer not null,
  in_gallery boolean not null, -- visible to whoever has the event's link
  by_hand boolean not null -- uploaded by staff: kept without a link
);
create index photos_event_id on public.photos (event_id, created_at desc);

alter table public.events enable row level security;
alter table public.links enable row level security;
alter table public.photos enable row level security;

revoke all on public.events, public.links, public.photos from anon, authenticated;
grant select, insert, update, delete on public.events, public.links, public.photos to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 20971520, array['image/jpeg']);
