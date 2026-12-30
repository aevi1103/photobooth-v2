import { del, issueSignedToken } from "@vercel/blob";
import { beforeEach, expect, test, vi } from "vitest";
import * as events from "@/app/api/booth/events/route";
import * as files from "@/app/api/booth/files/route";
import * as links from "@/app/api/booth/links/route";
import * as photos from "@/app/api/booth/photos/route";
import { hash, newSecret } from "@/features/gallery/lib/secrets";
import { cleanUp } from "@/features/gallery/services/clean-up";
import { claimLink, findLink, startClock } from "@/features/gallery/services/links";
import { loadPhotos } from "@/features/gallery/services/photos";
import { rows } from "@/lib/db";

vi.mock("@vercel/blob", () => ({
  del: vi.fn(),
  issueSignedToken: vi.fn(async () => ({})),
  presignUrl: vi.fn(async (_token, { operation, pathname }) => ({
    presignedUrl: `https://blob/${pathname}?for=${operation}`,
  })),
}));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const WEDDING = id(1);
const PARTY = id(2);
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

type Handler = (request: Request) => Promise<Response>;

const call = (handler: Handler, { query = "", body = undefined as unknown, key = "booth" } = {}) =>
  handler(
    new Request(`http://localhost/${query}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${key}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );

async function share(token: string, link: object = {}) {
  const defaults = { event_id: WEDDING, photo_id: null, one_time: true, expires_at: inDays(7) };
  const body = { id: crypto.randomUUID(), token_hash: hash(token), ...defaults, ...link };
  return (await call(links.POST, { body })).json();
}

const photo = (n: number, changes: object = {}) => ({
  id: id(n),
  event_id: WEDDING,
  created_at: "2027-01-10T18:00:00.123456+00:00",
  kind: "guest",
  filter: "mono",
  width: 3,
  height: 2,
  in_gallery: true,
  by_hand: false,
  ...changes,
});

const save = (n: number, changes?: object) => call(photos.PUT, { body: photo(n, changes) });

beforeEach(async () => {
  vi.clearAllMocks();
  await rows("truncate links, photos, events");
  await call(events.PUT, { body: { id: WEDDING, name: "Ana" } });
  await call(events.PUT, { body: { id: PARTY, name: "Party" } });
});

test("only the booth's key opens its routes", async () => {
  const handlers = [links, events, photos, files].flatMap((route) => Object.values(route));
  expect(handlers).toHaveLength(8);
  for (const handler of handlers as Handler[]) {
    expect((await call(handler, { key: "wrong", body: {} })).status).toBe(401);
    expect((await handler(new Request("http://localhost"))).status).toBe(401);
  }
  vi.stubEnv("BOOTH_KEY", "");
  expect((await call(links.GET, { key: "" })).status).toBe(401);
  vi.unstubAllEnvs();
});

test("only one of two devices gets a one-time link", async () => {
  const token = newSecret();
  await share(token);
  const claims = await Promise.all(["a", "b", "c", "d"].map((device) => claimLink(token, device)));
  expect(claims.filter(Boolean)).toHaveLength(1);
  expect(claims.find(Boolean)?.expires).toBeInstanceOf(Date);
  expect(await findLink(token)).toMatchObject({ event: { name: "Ana" }, one_time: true });
  const [link] = await (await call(links.GET)).json();
  expect(link.opened_at).not.toBeNull();
  expect(link).not.toHaveProperty("token_hash");
});

test("expired and deleted links cannot be claimed", async () => {
  const [expired, deleted] = [newSecret(), newSecret()];
  await share(expired, { expires_at: inDays(-1) });
  const link = await share(deleted);
  expect((await call(links.DELETE, { query: `?id=${link.id}` })).status).toBe(200);
  expect(await claimLink(expired, "a")).toBeNull();
  expect(await claimLink(deleted, "a")).toBeNull();
  expect(await findLink(deleted)).toBeNull();
  expect(await (await call(links.GET)).json()).toEqual([]);
});

test("the booth reads back exactly what it saved", async () => {
  await save(10, { filter: "warm" });
  await save(10);
  const [saved] = await (await call(photos.GET)).json();
  expect(saved).toEqual(photo(10));
});

test("photos come in pages", async () => {
  await rows(
    `insert into photos select gen_random_uuid(), null, now(), 'guest', null, 3, 2, false, true
     from generate_series(1, 1001)`,
  );
  const first = await (await call(photos.GET)).json();
  expect(first).toHaveLength(1000);
  const rest = await (await call(photos.GET, { query: `?after=${first[999].id}` })).json();
  expect(rest).toHaveLength(1);
});

test("wrong data is refused, so the booth does not send it again and again", async () => {
  expect((await save(10, { event_id: id(99) })).status).toBe(400);
  expect((await save(10, { width: "wide" })).status).toBe(400);
  expect((await call(links.DELETE, { query: "?id=x" })).status).toBe(400);
});

test("the booth can upload only photos", async () => {
  const names = [
    "../a.jpg",
    "a.jpg",
    `${id(1)}.html`,
    `x${id(1)}.jpg`,
    `${id(1)}.jpg/x`,
    "*",
    null,
  ];
  for (const name of names) {
    expect((await call(files.POST, { body: { name } })).status).toBe(400);
  }
  expect(issueSignedToken).not.toHaveBeenCalled();
  const small = await call(files.POST, { body: { name: `${id(1)}-small.jpg` } });
  expect(await small.json()).toEqual({ url: `https://blob/${id(1)}-small.jpg?for=put` });
  expect(issueSignedToken).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: `${id(1)}-small.jpg`, operations: ["put"] }),
  );
});

test("a link shows only its own photos, newest first", async () => {
  const [event, single] = [newSecret(), newSecret()];
  await share(event);
  await share(single, { event_id: null, photo_id: id(12), one_time: false });
  await save(10);
  await save(11, { created_at: "2027-01-10T19:00:00+00:00" });
  await save(12, { in_gallery: false });
  await save(13, { event_id: PARTY });
  const shown = async (token: string) => {
    const link = await findLink(token);
    return (await loadPhotos(link!)).map((photo) => photo.id);
  };
  expect(await shown(event)).toEqual([id(11), id(10)]);
  expect(await shown(single)).toEqual([id(12)]);
});

const HOUR = 3_600_000;

async function hoursLeft(token: string) {
  const link = await findLink(token);
  return Math.round((Date.parse(link!.expires_at) - Date.now()) / HOUR);
}

test("a guest's link lasts 24 hours from the first time it shows the photo", async () => {
  const token = newSecret();
  await share(token, { event_id: null, photo_id: id(10), one_time: false, open_hours: 24 });
  await startClock(token);
  expect(await hoursLeft(token)).toBe(7 * 24);
  await save(10);
  await startClock(token);
  expect(await hoursLeft(token)).toBe(24);
  await rows("update links set expires_at = expires_at - interval '3 hours'");
  await startClock(token);
  expect(await hoursLeft(token)).toBe(21);
  const [link] = await (await call(links.GET)).json();
  expect(link).toMatchObject({ open_hours: 24, opened_at: expect.any(String) });
});

test("the clock leaves staff links and expired links alone", async () => {
  const [staff, expired] = [newSecret(), newSecret()];
  const single = { event_id: null, photo_id: id(10), one_time: false };
  await share(staff, single);
  await share(expired, { ...single, open_hours: 24, expires_at: inDays(-1) });
  await save(10);
  for (const token of [staff, expired, "no token"]) await startClock(token);
  expect(await hoursLeft(staff)).toBe(7 * 24);
  expect(await hoursLeft(expired)).toBe(-24);
});

test("a removed photo loses its files before its record", async () => {
  await save(10);
  vi.mocked(del).mockRejectedValueOnce(new Error("Blob is down"));
  await expect(call(photos.DELETE, { query: `?id=${id(10)}` })).rejects.toThrow("Blob is down");
  expect(await (await call(photos.GET)).json()).toHaveLength(1);
  await call(photos.DELETE, { query: `?id=${id(10)}` });
  expect(del).toHaveBeenLastCalledWith([`${id(10)}.jpg`, `${id(10)}-small.jpg`]);
  expect(await (await call(photos.GET)).json()).toEqual([]);
});

test("the clean-up removes photos without a link, and links long after they expire", async () => {
  await share(newSecret());
  await share(newSecret(), { event_id: PARTY, expires_at: inDays(-1) });
  await share(newSecret(), { event_id: PARTY, expires_at: inDays(-31) });
  await save(10);
  await save(11, { event_id: PARTY });
  await save(12, { event_id: PARTY, by_hand: true });
  expect(await cleanUp()).toBe(1);
  expect(del).toHaveBeenCalledWith([`${id(11)}.jpg`, `${id(11)}-small.jpg`]);
  expect(await rows("select id from photos order by id")).toEqual([{ id: id(10) }, { id: id(12) }]);
  expect(await rows("select id from links")).toHaveLength(2);
});
