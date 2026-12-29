import { callCamera } from "@/lib/camera-client";
import { staffOnly } from "@/lib/guard";

export const POST = staffOnly(() => callCamera("/reconnect", { method: "POST" }));
