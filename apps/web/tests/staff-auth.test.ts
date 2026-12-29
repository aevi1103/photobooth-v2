import { beforeEach, expect, test } from "vitest";
import { checkPin, isStaff, resetAttempts } from "@/features/staff/lib/staff-auth";
import { isValidPinSetting } from "@/lib/settings";

const NOW = 1_800_000_000_000;
const withCookie = (cookie: string) => new Request("http://localhost/", { headers: { cookie } });

beforeEach(resetAttempts);

function login(now = NOW) {
  const result = checkPin("2468", now);
  if (!result.ok) throw new Error("expected the PIN to work");
  return result.cookie;
}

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

test("five wrong PINs lock the pad for 60 seconds, even for the right PIN", () => {
  for (let i = 0; i < 4; i++) expect(checkPin("0000", NOW)).toEqual({ ok: false, retryAfter: 0 });
  expect(checkPin("0000", NOW)).toEqual({ ok: false, retryAfter: 60 });
  expect(checkPin("2468", NOW + 30_000)).toEqual({ ok: false, retryAfter: 30 });
  expect(checkPin("2468", NOW + 60_000).ok).toBe(true);
});

test("a right PIN clears earlier mistakes", () => {
  for (let i = 0; i < 4; i++) checkPin("0000", NOW);
  login();
  expect(checkPin("0000", NOW)).toEqual({ ok: false, retryAfter: 0 });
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
