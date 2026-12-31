import { checkPin, refusePin, reportSignIn, withSession } from "@/features/staff/lib/staff-auth";
import { badRequest } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const POST = guarded(async (request) => {
  const body = await request.json().catch(() => null);
  if (typeof body?.pin !== "string") return badRequest();
  const check = await checkPin(body.pin, Date.now());
  if (check.answer === "right") {
    await reportSignIn("signed-in");
    return withSession(new Response(null, { status: 204 }), Date.now());
  }
  if (check.answer === "default") {
    await reportSignIn("default-pin");
    return Response.json({ code: "change_pin" });
  }
  return refusePin(check);
});
