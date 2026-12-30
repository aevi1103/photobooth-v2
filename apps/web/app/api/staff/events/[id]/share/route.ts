import { byId } from "@/features/staff/lib/by-id";
import { sendJson } from "@/features/staff/lib/send-json";
import { callCamera } from "@/lib/camera-client";

export const POST = byId((id, request) => sendJson(`/events/${id}/share`, request));

export const DELETE = byId((id) => callCamera(`/events/${id}/share`, { method: "DELETE" }));
