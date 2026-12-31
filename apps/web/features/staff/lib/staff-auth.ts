import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { callCamera } from "@/lib/camera-client";
import { problem } from "@/lib/guard";
import { isValidPinSetting } from "@/lib/settings";

const COOKIE = "staff";
const SESSION_MS = 10 * 60_000;
const LOCK_MS = 60_000;
const MAX_WRONG = 5;

type AuthState = { key: Buffer; wrong: number; lockedUntil: number };

// On globalThis because Next.js may load this module more than once, and every route must share one key and one count.
const shared = globalThis as typeof globalThis & { boothStaffAuth?: AuthState };
shared.boothStaffAuth ??= { key: randomBytes(32), wrong: 0, lockedUntil: 0 };
const state = shared.boothStaffAuth;

const sign = (value: string) => createHmac("sha256", state.key).update(value).digest();

/** Works for 10 minutes from `now`. */
function newCookie(now: number) {
  const expires = String(now + SESSION_MS);
  return `${COOKIE}=${expires}.${sign(expires).toString("hex")}; HttpOnly; SameSite=Strict; Path=/api/staff; Max-Age=${SESSION_MS / 1000}`;
}

/** Every answer extends the session, so staff are not cut off while they work. */
export function withSession(response: Response, now: number) {
  response.headers.set("set-cookie", newCookie(now));
  return response;
}

export function resetAttempts() {
  state.wrong = 0;
  state.lockedUntil = 0;
}

/** STAFF_PIN from .env, which only works until staff choose their own. */
export function isDefaultPin(pin: string) {
  const expected = process.env.STAFF_PIN;
  // Comparing signatures keeps both sides the same length, as timingSafeEqual requires.
  return isValidPinSetting(expected) && timingSafeEqual(sign(pin), sign(expected));
}

type PinAnswer = "right" | "default" | "wrong" | "offline";

async function askForPin(pin: string): Promise<PinAnswer> {
  const response = await callCamera("/staff-pin/check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  const saved = response.ok ? await response.json().catch(() => null) : null;
  // Without an answer nobody knows whether staff chose a PIN, so the one from .env must not work either.
  if (typeof saved?.set !== "boolean") return "offline";
  if (saved.set) return saved.ok ? "right" : "wrong";
  return isDefaultPin(pin) ? "default" : "wrong";
}

/** For the audit log. Staff get in even if it cannot be written. */
export const reportSignIn = (result: "signed-in" | "default-pin" | "wrong-pin" | "locked") =>
  callCamera("/audit/sign-ins", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ result }),
  });

type PinCheck =
  { answer: "right" | "default" | "offline" } | { answer: "wrong"; retryAfter: number };

/** `retryAfter` is in seconds; 0 means another try is allowed now. */
export async function checkPin(pin: string, now: number): Promise<PinCheck> {
  const secondsLocked = () => Math.max(0, Math.ceil((state.lockedUntil - now) / 1000));
  if (secondsLocked()) return { answer: "wrong", retryAfter: secondsLocked() };
  // Counted before asking, so that many tries at once cannot pass the limit.
  state.wrong += 1;
  const isLast = state.wrong >= MAX_WRONG;
  if (isLast) {
    state.wrong = 0;
    state.lockedUntil = now + LOCK_MS;
  }
  const answer = await askForPin(pin);
  if (answer === "wrong") {
    await reportSignIn(isLast ? "locked" : "wrong-pin");
    return { answer, retryAfter: secondsLocked() };
  }
  if (answer !== "offline") resetAttempts();
  else if (isLast) Object.assign(state, { wrong: MAX_WRONG - 1, lockedUntil: 0 });
  else state.wrong = Math.max(0, state.wrong - 1);
  return { answer };
}

export function refusePin(check: PinCheck) {
  if (check.answer !== "wrong") {
    return problem(503, "offline", "The booth is not answering. Try again.");
  }
  const { retryAfter } = check;
  return retryAfter
    ? problem(429, "locked", "Too many tries.", { retryAfter })
    : problem(401, "wrong_pin", "Wrong PIN", { retryAfter });
}

export function isStaff(request: Request, now: number): boolean {
  const cookies = request.headers.get("cookie") ?? "";
  const match = cookies.match(/(?:^|;\s*)staff=(\d+)\.([0-9a-f]{64})(?:;|$)/);
  if (!match) return false;
  return timingSafeEqual(Buffer.from(match[2], "hex"), sign(match[1])) && now < Number(match[1]);
}
