import { staffOnly } from "@/features/staff/lib/staff-only";
import { postCapture } from "@/lib/camera-client";

export const POST = staffOnly(() => postCapture(crypto.randomUUID(), "staff"));
