import { staffOnly } from "@/features/staff/lib/staff-only";
import { callCamera } from "@/lib/camera-client";

export const POST = staffOnly((request) =>
  callCamera("/event-images", { method: "POST", body: request.body, duplex: "half" }),
);
