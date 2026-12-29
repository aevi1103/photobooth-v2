import { staffOnly } from "@/features/staff/lib/staff-only";
import { callCamera } from "@/lib/camera-client";

export const GET = staffOnly(() => callCamera("/settings"));

export const PUT = staffOnly(async (request) =>
  callCamera("/settings", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  }),
);
