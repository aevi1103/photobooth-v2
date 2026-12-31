import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { checkPin, isStaff, resetAttempts, withSession } from "@/features/staff/lib/staff-auth";
import { isValidPinSetting } from "@/lib/settings";

const NOW = 1_800_000_000_000;
const withCookie = (cookie: string) => new Request("http://localhost/", { headers: { cookie } });

type Saved = { set: boolean; ok?: boolean };
const camera = vi.fn<typeof fetch>();
const answer = (saved: Saved) => camera.mockImplementation(async () => Response.json(saved));
const savedPin = (pin: string) =>
  camera.mockImplementation(async (_url, init) =>
    Response.json({ set: true, ok: JSON.parse(String(init?.body)).pin === pin }),
  );

beforeEach(() => {
  resetAttempts();
  savedPin("9753");
  vi.stubGlobal("fetch", camera);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const login = (now = NOW) =>
  (withSession(new Response(), now).headers.get("set-cookie") ?? "").split(";")[0];

test("the right PIN signs in for 10 minutes", () => {
  const cookie = login();
  expect(isStaff(withCookie(`other=1; ${cookie}`), NOW + 599_000)).toBe(true);
  expect(isStaff(withCookie(cookie), NOW + 601_000)).toBe(false);
});

test("a changed or missing cookie fails", () => {
  const cookie = login();
  const later = cookie.replace(/\d{13}/, String(NOW + 9_999_999));
  expect(later).not.toBe(cookie);
  for (const bad of [later, `${cookie}0`, cookie.slice(0, -1), "staff=", "staff=x.y", ""]) {
    expect(isStaff(withCookie(bad), NOW)).toBe(false);
  }
});

test("the PIN from .env works only until staff choose their own", async () => {
  answer({ set: false });
  expect(await checkPin("2468", NOW)).toEqual({ answer: "default" });
  expect(await checkPin("9753", NOW)).toEqual({ answer: "wrong", retryAfter: 0 });
  savedPin("9753");
  expect(await checkPin("2468", NOW)).toEqual({ answer: "wrong", retryAfter: 0 });
  expect(await checkPin("9753", NOW)).toEqual({ answer: "right" });
});

test("without an answer from the booth no PIN works, and no try is counted", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const down of [
    async () => Response.json({ code: "database" }, { status: 503 }),
    async () => new Response("not JSON"),
    async () => {
      throw new TypeError("fetch failed");
    },
  ]) {
    camera.mockImplementation(down);
    for (let i = 0; i < 6; i++) expect(await checkPin("2468", NOW)).toEqual({ answer: "offline" });
  }
  savedPin("9753");
  expect(await checkPin("0000", NOW)).toEqual({ answer: "wrong", retryAfter: 0 });
});

test("five wrong PINs lock the pad for 60 seconds, even for the right PIN", async () => {
  for (let i = 0; i < 4; i++)
    expect(await checkPin("0000", NOW)).toEqual({ answer: "wrong", retryAfter: 0 });
  expect(await checkPin("0000", NOW)).toEqual({ answer: "wrong", retryAfter: 60 });
  expect(await checkPin("9753", NOW + 30_000)).toEqual({ answer: "wrong", retryAfter: 30 });
  expect(await checkPin("9753", NOW + 60_000)).toEqual({ answer: "right" });
});

test("many tries at once do not get past the lock", async () => {
  await Promise.all(Array.from({ length: 50 }, () => checkPin("0000", NOW)));
  const checks = camera.mock.calls.filter(([url]) => String(url).endsWith("/staff-pin/check"));
  expect(checks).toHaveLength(5);
});

test("a right PIN clears earlier mistakes", async () => {
  for (let i = 0; i < 4; i++) await checkPin("0000", NOW);
  await checkPin("9753", NOW);
  expect(await checkPin("0000", NOW)).toEqual({ answer: "wrong", retryAfter: 0 });
});

test.each([
  ["1234", true],
  ["123456", true],
  ["123", false],
  ["12a4", false],
  ["", false],
  [undefined, false],
])("PIN setting %s is valid: %s", (pin, valid) => {
  expect(isValidPinSetting(pin)).toBe(valid);
});
