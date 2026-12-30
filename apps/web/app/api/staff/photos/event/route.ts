import { sendJson } from "@/features/staff/lib/send-json";
import { staffOnly } from "@/features/staff/lib/staff-only";

export const PUT = staffOnly((request) => sendJson("/photos/event", request));
