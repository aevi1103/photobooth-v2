import {
  checkPin,
  isDefaultPin,
  refusePin,
  reportSignIn,
  withSession,
} from "@/features/staff/lib/staff-auth";
import { badRequest, callCamera } from "@/lib/camera-client";
import { guarded, problem } from "@/lib/guard";
import { isValidNewPin } from "@/lib/settings";

/** Needs the current PIN in place of a session: the PIN from .env gives none. */
export const PUT = guarded(async (request) => {
  const body = await request.json().catch(() => null);
  if (typeof body?.current !== "string" || typeof body.pin !== "string") return badRequest();
  const { current, pin } = body;
  const check = await checkPin(current, Date.now());
  if (check.answer !== "right" && check.answer !== "default") return refusePin(check);
  if (!isValidNewPin(pin)) return problem(400, "invalid_pin", "Use 4 to 12 digits.");
  if (isDefaultPin(pin)) {
    return problem(400, "default_pin", "This is the PIN from the .env file. Choose another one.");
  }
  const saved = await callCamera("/staff-pin", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  if (!saved.ok) return saved;
  if (check.answer === "default") await reportSignIn("signed-in");
  return withSession(new Response(null, { status: 204 }), Date.now());
});
