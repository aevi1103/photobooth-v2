import { checkPin } from "@/features/staff/lib/staff-auth";
import { badRequest } from "@/lib/camera-client";
import { guarded, problem } from "@/lib/guard";

export const POST = guarded(async (request) => {
  const body = await request.json().catch(() => null);
  if (typeof body?.pin !== "string") return badRequest();
  const result = checkPin(body.pin, Date.now());
  if (result.ok) {
    const cookie = `${result.cookie}; HttpOnly; SameSite=Strict; Path=/api/staff; Max-Age=600`;
    return new Response(null, { status: 204, headers: { "set-cookie": cookie } });
  }
  const { retryAfter } = result;
  return retryAfter
    ? problem(429, "locked", "Too many tries.", { retryAfter })
    : problem(401, "wrong_pin", "Wrong PIN.", { retryAfter });
});
