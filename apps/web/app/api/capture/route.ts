import { badRequest, isPhotoId, postCapture } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const POST = guarded(async (request) => {
  const body = await request.json().catch(() => null);
  return isPhotoId(body?.id) ? postCapture(body.id, "guest") : badRequest();
});
