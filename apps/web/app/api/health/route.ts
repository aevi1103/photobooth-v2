import { callCamera } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async () => {
  const response = await callCamera("/status", { signal: AbortSignal.timeout(2_500) });
  const status = response.ok ? await response.json() : {};
  return Response.json({
    ready: Boolean(status.connected && !status.storage_low),
    simulated: Boolean(status.simulated),
  });
});
