import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE = "staff";
const SESSION_MS = 10 * 60_000;
const LOCK_MS = 60_000;
const MAX_WRONG = 5;

type AuthState = { key: Buffer; wrong: number; lockedUntil: number };

// On globalThis because Next.js may load this module more than once, and every route must share one key and one count.
const shared = globalThis as typeof globalThis & { boothStaffAuth?: AuthState };
const state = (shared.boothStaffAuth ??= { key: randomBytes(32), wrong: 0, lockedUntil: 0 });

const sign = (value: string) => createHmac("sha256", state.key).update(value).digest();

export function isValidPinSetting(pin: string | undefined): pin is string {
  return /^\d{4,}$/.test(pin ?? "");
}

export function resetAttempts() {
  state.wrong = 0;
  state.lockedUntil = 0;
}

/** `retryAfter` is in seconds; 0 means another try is allowed now. */
export function checkPin(
  pin: string,
  now: number,
): { ok: true; cookie: string } | { ok: false; retryAfter: number } {
  if (now < state.lockedUntil)
    return { ok: false, retryAfter: Math.ceil((state.lockedUntil - now) / 1000) };
  const expected = process.env.STAFF_PIN;
  // Comparing signatures keeps both sides the same length, as timingSafeEqual requires.
  if (isValidPinSetting(expected) && timingSafeEqual(sign(pin), sign(expected))) {
    resetAttempts();
    const expires = String(now + SESSION_MS);
    return { ok: true, cookie: `${COOKIE}=${expires}.${sign(expires).toString("hex")}` };
  }
  state.wrong += 1;
  if (state.wrong < MAX_WRONG) return { ok: false, retryAfter: 0 };
  state.wrong = 0;
  state.lockedUntil = now + LOCK_MS;
  return { ok: false, retryAfter: LOCK_MS / 1000 };
}

export function isStaff(request: Request, now: number): boolean {
  const cookies = request.headers.get("cookie") ?? "";
  const match = cookies.match(/(?:^|;\s*)staff=(\d+)\.([0-9a-f]{64})(?:;|$)/);
  if (!match) return false;
  return timingSafeEqual(Buffer.from(match[2], "hex"), sign(match[1])) && now < Number(match[1]);
}
