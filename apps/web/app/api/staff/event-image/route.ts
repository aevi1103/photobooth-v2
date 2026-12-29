import { callCamera } from "@/lib/camera-client";
import { staffOnly } from "@/lib/guard";

export const POST = staffOnly((request) =>
  callCamera("/event-images", { method: "POST", body: request.body, duplex: "half" }),
);
