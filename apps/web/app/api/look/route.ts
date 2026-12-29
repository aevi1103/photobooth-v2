import { callCamera } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async () => {
  const response = await callCamera("/settings");
  if (!response.ok) return response;
  const { brightness, countdown, collage, filters, hidden, event, theme } = (await response.json())
    .settings;
  return Response.json(
    { brightness, countdown, collage, filters, hidden, event, theme },
    { headers: { "cache-control": "no-store" } },
  );
});
