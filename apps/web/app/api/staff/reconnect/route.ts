import { staffOnly } from "@/features/staff/lib/staff-only";
import { callCamera } from "@/lib/camera-client";

export const POST = staffOnly(() => callCamera("/reconnect", { method: "POST" }));
