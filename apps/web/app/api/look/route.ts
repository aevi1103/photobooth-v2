import { callCamera } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async () => {
  const response = await callCamera("/settings");
  if (!response.ok) return response;
  const { brightness, filters } = (await response.json()).settings;
  return Response.json({ brightness, filters }, { headers: { "cache-control": "no-store" } });
});
