import { callCamera } from "@/lib/camera-client";
import { staffOnly } from "@/lib/guard";

export const GET = staffOnly(() => callCamera("/settings"));

export const PUT = staffOnly(async (request) =>
  callCamera("/settings", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  }),
);
