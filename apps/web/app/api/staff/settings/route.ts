import { sendJson } from "@/features/staff/lib/send-json";
import { staffOnly } from "@/features/staff/lib/staff-only";
import { callCamera } from "@/lib/camera-client";

export const GET = staffOnly(() => callCamera("/settings"));

export const PUT = staffOnly((request) => sendJson("/settings", request));
