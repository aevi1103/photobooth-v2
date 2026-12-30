import { badRequest, callCamera, isPhotoId } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const POST = guarded(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isPhotoId(id)) return badRequest();
  return callCamera(`/photos/${id}/guest-link`, { method: "POST" });
});
