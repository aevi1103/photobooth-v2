import { byId } from "@/features/staff/lib/by-id";
import { callCamera } from "@/lib/camera-client";

export const GET = byId((id) => callCamera(`/photos/${id}/thumbnail`));
