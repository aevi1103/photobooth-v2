import { postCapture } from "@/lib/camera-client";
import { staffOnly } from "@/lib/guard";

export const POST = staffOnly(() => postCapture(crypto.randomUUID(), "staff"));
