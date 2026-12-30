import { byId } from "@/features/staff/lib/by-id";
import { callCamera } from "@/lib/camera-client";

const switchEvent = byId((id, { method }) => callCamera(`/events/${id}/current`, { method }));

export { switchEvent as DELETE, switchEvent as PUT };
