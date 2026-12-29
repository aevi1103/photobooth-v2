import { staffOnly } from "@/features/staff/lib/staff-only";
import { callCamera } from "@/lib/camera-client";

export const POST = staffOnly((request) => {
  const large = new URL(request.url).searchParams.get("large") === "true";
  return callCamera(`/event-images${large ? "?large=true" : ""}`, {
    method: "POST",
    body: request.body,
    duplex: "half",
  });
});
