import { guestSettings } from "@/features/booth/lib/guest-settings";
import { callCamera } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async () => {
  const response = await callCamera("/settings");
  if (!response.ok) return response;
  return Response.json(guestSettings((await response.json()).settings), {
    headers: { "cache-control": "no-store" },
  });
});
