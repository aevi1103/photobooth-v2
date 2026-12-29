import { callCamera } from "@/lib/camera-client";
import { staffOnly } from "@/lib/guard";

export const GET = staffOnly(() => callCamera("/status"));
