import { byId } from "@/features/staff/lib/by-id";
import { sendJson } from "@/features/staff/lib/send-json";
import { callCamera } from "@/lib/camera-client";

export const PUT = byId((id, request) => sendJson(`/events/${id}`, request));

export const DELETE = byId((id) => callCamera(`/events/${id}`, { method: "DELETE" }));
