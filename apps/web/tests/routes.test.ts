import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as capture from "@/app/api/capture/route";
import * as collages from "@/app/api/collages/[id]/route";
import * as eventImage from "@/app/api/event-image/[id]/route";
import * as health from "@/app/api/health/route";
import * as look from "@/app/api/look/route";
import * as filtered from "@/app/api/photos/[id]/filtered/route";
import * as guestLink from "@/app/api/photos/[id]/guest-link/route";
import * as original from "@/app/api/photos/[id]/original/route";
import * as audit from "@/app/api/staff/audit/route";
import * as addEventImage from "@/app/api/staff/event-image/route";
import * as currentEvent from "@/app/api/staff/events/[id]/current/route";
import * as event from "@/app/api/staff/events/[id]/route";
import * as eventShare from "@/app/api/staff/events/[id]/share/route";
import * as events from "@/app/api/staff/events/route";
import * as gallery from "@/app/api/staff/gallery/route";
import * as login from "@/app/api/staff/login/route";
import * as logs from "@/app/api/staff/logs/route";
import * as staffFiltered from "@/app/api/staff/photos/[id]/filtered/route";
import * as photoShare from "@/app/api/staff/photos/[id]/share/route";
import * as thumbnail from "@/app/api/staff/photos/[id]/thumbnail/route";
import * as photosCloud from "@/app/api/staff/photos/cloud/route";
import * as photosEvent from "@/app/api/staff/photos/event/route";
import * as photos from "@/app/api/staff/photos/route";
import * as pin from "@/app/api/staff/pin/route";
import * as reconnect from "@/app/api/staff/reconnect/route";
import * as settings from "@/app/api/staff/settings/route";
import * as sharing from "@/app/api/staff/sharing/route";
import * as status from "@/app/api/staff/status/route";
import * as testShot from "@/app/api/staff/test-shot/route";
import { resetAttempts } from "@/features/staff/lib/staff-auth";

const ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11";
const local = { host: "localhost:3000", origin: "http://localhost:3000" };
const send = (method: string, body?: BodyInit, headers = {}, url = "http://localhost:3000/api") =>
  new Request(url, { method, body, headers: { ...local, ...headers } });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

const camera = vi.fn<typeof fetch>();
beforeEach(() => {
  resetAttempts();
  camera.mockReset();
  camera.mockImplementation(async (url) =>
    Response.json(
      String(url).endsWith("/staff-pin/check")
        ? { set: true, ok: true }
        : { connected: true, storage_low: false, simulated: true, battery: 80 },
    ),
  );
  vi.stubGlobal("fetch", camera);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const signIns = () =>
  camera.mock.calls
    .filter(([url]) => String(url).endsWith("/audit/sign-ins"))
    .map(([, init]) => JSON.parse(String(init?.body)).result);

const call = () => {
  const [url, init] = camera.mock.calls[0];
  return { url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined };
};

test("health tells guests only what the screen needs", async () => {
  const response = await health.GET(send("GET"));
  expect(await response.json()).toEqual({ ready: true, simulated: true });
});

test("health is not ready when storage is low or the service is down", async () => {
  camera.mockResolvedValueOnce(
    Response.json({ connected: true, storage_low: true, simulated: false }),
  );
  expect(await (await health.GET(send("GET"))).json()).toEqual({ ready: false, simulated: false });
  camera.mockRejectedValueOnce(new TypeError("fetch failed"));
  expect(await (await health.GET(send("GET"))).json()).toEqual({ ready: false, simulated: false });
});

test("guests cannot choose the kind of photo", async () => {
  await capture.POST(send("POST", JSON.stringify({ id: ID, kind: "staff" })));
  expect(call()).toEqual({ url: "http://camera.invalid/capture", body: { id: ID, kind: "guest" } });
});

test.each(["{", "{}", '{"id":"../status"}'])("refuses capture body %s", async (body) => {
  expect((await capture.POST(send("POST", body))).status).toBe(400);
  expect(camera).not.toHaveBeenCalled();
});

test("camera errors keep their status and code", async () => {
  camera.mockResolvedValue(
    Response.json({ code: "not_fired", message: "No photo" }, { status: 502 }),
  );
  const response = await capture.POST(send("POST", JSON.stringify({ id: ID })));
  expect(response.status).toBe(502);
  expect((await response.json()).code).toBe("not_fired");
});

test("an unreachable camera service is reported as offline", async () => {
  camera.mockRejectedValue(new TypeError("fetch failed"));
  const response = await capture.POST(send("POST", JSON.stringify({ id: ID })));
  expect(response.status).toBe(503);
  expect((await response.json()).code).toBe("offline");
});

test("photo routes refuse ids and filters that are not real", async () => {
  expect((await original.GET(send("GET"), params("../../status"))).status).toBe(400);
  expect((await filtered.PUT(send("PUT", "x"), params("../../status"))).status).toBe(400);
  const url = "http://localhost:3000/api?filter=nope";
  expect((await filtered.PUT(send("PUT", "x", {}, url), params(ID))).status).toBe(400);
  expect(camera).not.toHaveBeenCalled();
});

test("a guest can ask for a link to one real photo, from the booth only", async () => {
  expect((await guestLink.POST(send("POST"), params("../../status"))).status).toBe(400);
  const evil = { origin: "https://evil.example" };
  expect((await guestLink.POST(send("POST", undefined, evil), params(ID))).status).toBe(403);
  expect(camera).not.toHaveBeenCalled();
  await guestLink.POST(send("POST"), params(ID));
  expect(camera).toHaveBeenCalledExactlyOnceWith(
    `http://camera.invalid/photos/${ID}/guest-link`,
    expect.objectContaining({ method: "POST" }),
  );
});

test("a photo can be saved with a custom filter", async () => {
  const url = "http://localhost:3000/api?filter=custom-0a1b2c3d";
  expect((await filtered.PUT(send("PUT", "x", {}, url), params(ID))).status).toBe(200);
  expect(String(camera.mock.calls[0][0])).toMatch(/filter=custom-0a1b2c3d$/);
});

test("guests get the look, countdown, collage, event and theme, not the camera settings", async () => {
  const shown = {
    brightness: 10,
    countdown: 5,
    orientation: "portrait",
    collage: { enabled: true, photos: 3 },
    filters: [],
    hidden: ["mono"],
    default_filter: "vivid",
    event: { title: "Ana & Ben", details: "", image: null },
    theme: { color: "rose", mode: "dark" },
  };
  const body = { settings: { exposure: { iso: "200" }, ...shown }, choices: {} };
  camera.mockResolvedValueOnce(Response.json(body));
  expect(await (await look.GET(send("GET"))).json()).toEqual(shown);
  camera.mockRejectedValueOnce(new TypeError("fetch failed"));
  expect((await look.GET(send("GET"))).status).toBe(503);
});

test("the event image may stay in the browser's cache, unlike an error", async () => {
  expect((await eventImage.GET(send("GET"), params("../../status"))).status).toBe(400);
  const cache = async () =>
    (await eventImage.GET(send("GET"), params(ID))).headers.get("cache-control");
  expect(await cache()).toContain("immutable");
  expect(String(camera.mock.calls[0][0])).toBe(`http://camera.invalid/event-images/${ID}`);
  camera.mockResolvedValueOnce(Response.json({}, { status: 404 }));
  expect(await cache()).toBe("no-store");
});

test("a picture for prints is asked for in a larger size", async () => {
  const signedIn = await login.POST(send("POST", '{"pin":"2468"}'));
  const cookie = (signedIn.headers.get("set-cookie") ?? "").split(";")[0];
  const add = (query: string) =>
    addEventImage.POST(
      new Request(`http://localhost:3000/api/staff/event-image${query}`, {
        method: "POST",
        headers: { ...local, cookie },
        body: "x",
      }),
    );
  camera.mockClear();
  await add("");
  await add("?large=true");
  expect(camera.mock.calls.map(([url]) => String(url))).toEqual([
    "http://camera.invalid/event-images",
    "http://camera.invalid/event-images?large=true",
  ]);
});

test("other websites are refused on every route", async () => {
  const evil = { host: "evil.example", origin: "http://evil.example" };
  const responses = await Promise.all([
    health.GET(send("GET", undefined, evil)),
    capture.POST(send("POST", JSON.stringify({ id: ID }), evil)),
    original.GET(send("GET", undefined, evil), params(ID)),
    filtered.PUT(send("PUT", "x", evil), params(ID)),
    collages.PUT(send("PUT", "x", evil), params(ID)),
    login.POST(send("POST", '{"pin":"2468"}', evil)),
    pin.PUT(send("PUT", '{"current":"2468","pin":"9753"}', evil)),
    status.GET(send("GET", undefined, evil)),
    look.GET(send("GET", undefined, evil)),
    settings.PUT(send("PUT", "{}", evil)),
    eventImage.GET(send("GET", undefined, evil), params(ID)),
    addEventImage.POST(send("POST", "x", evil)),
  ]);
  expect(responses.map((response) => response.status)).toEqual(Array(12).fill(403));
  expect(camera).not.toHaveBeenCalled();
});

test("staff routes need a sign-in", async () => {
  const responses = await Promise.all([
    status.GET(send("GET")),
    photos.GET(send("GET")),
    logs.GET(send("GET")),
    audit.GET(send("GET")),
    testShot.POST(send("POST")),
    reconnect.POST(send("POST")),
    thumbnail.GET(send("GET"), params(ID)),
    staffFiltered.GET(send("GET"), params(ID)),
    settings.GET(send("GET")),
    settings.PUT(send("PUT", "{}")),
    addEventImage.POST(send("POST", "x")),
    events.GET(send("GET")),
    events.POST(send("POST", "{}")),
    event.PUT(send("PUT", "{}"), params(ID)),
    event.DELETE(send("DELETE"), params(ID)),
    currentEvent.PUT(send("PUT"), params(ID)),
    photosEvent.PUT(send("PUT", "{}")),
    gallery.GET(send("GET")),
    sharing.GET(send("GET")),
    photosCloud.PUT(send("PUT", "{}")),
    eventShare.POST(send("POST", "{}"), params(ID)),
    eventShare.DELETE(send("DELETE"), params(ID)),
    photoShare.POST(send("POST"), params(ID)),
  ]);
  expect(responses.map((response) => response.status)).toEqual(Array(23).fill(401));
  expect(camera).not.toHaveBeenCalled();
});

test("staff stay signed in while they work", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cookieOf = (response: Response) => (response.headers.get("set-cookie") ?? "").split(";")[0];
  let cookie = cookieOf(await login.POST(send("POST", '{"pin":"2468"}')));
  for (let minutes = 0; minutes < 15; minutes += 5) {
    vi.advanceTimersByTime(5 * 60_000);
    const answer = await status.GET(send("GET", undefined, { cookie }));
    expect(answer.status).toBe(200);
    cookie = cookieOf(answer);
  }
  vi.advanceTimersByTime(11 * 60_000);
  expect((await status.GET(send("GET", undefined, { cookie }))).status).toBe(401);
});

test("the PIN from .env gives no session until it is changed", async () => {
  let saved: string | null = null;
  camera.mockImplementation(async (url, init) => {
    if (String(url).endsWith("/audit/sign-ins")) return new Response(null, { status: 204 });
    const { pin: sent } = JSON.parse(String(init?.body));
    if (String(url).endsWith("/staff-pin/check"))
      return Response.json({ set: saved !== null, ok: sent === saved });
    saved = sent;
    return new Response(null, { status: 204 });
  });
  const signIn = (code: string) => login.POST(send("POST", JSON.stringify({ pin: code })));
  const change = (current: string, next: string) =>
    pin.PUT(send("PUT", JSON.stringify({ current, pin: next })));

  const first = await signIn("2468");
  expect(await first.json()).toEqual({ code: "change_pin" });
  expect(first.headers.get("set-cookie")).toBeNull();

  expect((await change("1111", "2468")).status).toBe(401);
  for (const next of ["2468", "123", "12a4", "1".repeat(13)]) {
    const refused = await change("2468", next);
    expect(refused.status).toBe(400);
    expect(refused.headers.get("set-cookie")).toBeNull();
  }
  expect(saved).toBeNull();

  const changed = await change("2468", "9753");
  expect(changed.status).toBe(204);
  expect(changed.headers.get("set-cookie")).toContain("staff=");
  expect((await signIn("2468")).status).toBe(401);
  expect((await signIn("9753")).status).toBe(204);
  expect(signIns()).toEqual(["default-pin", "wrong-pin", "signed-in", "wrong-pin", "signed-in"]);
});

test("a PIN that was not saved signs nobody in", async () => {
  camera.mockImplementation(async (url) =>
    String(url).endsWith("/staff-pin/check")
      ? Response.json({ set: false, ok: false })
      : Response.json({ code: "database", message: "Down" }, { status: 503 }),
  );
  const response = await pin.PUT(send("PUT", '{"current":"2468","pin":"9753"}'));
  expect(response.status).toBe(503);
  expect(response.headers.get("set-cookie")).toBeNull();
});

test("staff sign in, then take a test shot", async () => {
  const signedIn = await login.POST(send("POST", '{"pin":"2468"}'));
  const cookie = signedIn.headers.get("set-cookie") ?? "";
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Strict/i);
  const headers = { cookie: cookie.split(";")[0] };
  expect((await status.GET(send("GET", undefined, headers))).status).toBe(200);
  camera.mockClear();
  expect((await staffFiltered.GET(send("GET", undefined, headers), params("../x"))).status).toBe(
    400,
  );
  await staffFiltered.GET(send("GET", undefined, headers), params(ID));
  expect(call().url).toBe(`http://camera.invalid/photos/${ID}/filtered`);
  camera.mockClear();
  await testShot.POST(send("POST", undefined, headers));
  expect(call().body.kind).toBe("staff");
});

test("a wrong PIN is refused and then locked", async () => {
  camera.mockImplementation(async () => Response.json({ set: true, ok: false }));
  for (let i = 0; i < 4; i++)
    expect((await login.POST(send("POST", '{"pin":"1111"}'))).status).toBe(401);
  const locked = await login.POST(send("POST", '{"pin":"1111"}'));
  expect(locked.status).toBe(429);
  expect(await locked.json()).toMatchObject({ retryAfter: 60 });
  expect(signIns()).toEqual([...Array(4).fill("wrong-pin"), "locked"]);
  expect((await login.POST(send("POST", "[]"))).status).toBe(400);
});

test("a collage needs a real id and filter", async () => {
  const put = (id: string, filter: string) =>
    collages.PUT(send("PUT", "x", {}, `http://localhost:3000/api?filter=${filter}`), params(id));
  expect((await put("../status", "mono")).status).toBe(400);
  expect((await put(ID, "nonsense")).status).toBe(400);
  expect(camera).not.toHaveBeenCalled();
  expect((await put(ID, "mono")).status).toBe(200);
  expect(String(camera.mock.calls[0][0])).toBe(`http://camera.invalid/collages/${ID}?filter=mono`);
});
