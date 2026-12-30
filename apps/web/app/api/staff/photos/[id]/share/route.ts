import { byId } from "@/features/staff/lib/by-id";
import { callCamera } from "@/lib/camera-client";

export const POST = byId((id) => callCamera(`/photos/${id}/share`, { method: "POST" }));
