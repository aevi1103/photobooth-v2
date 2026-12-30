import { badRequest, callCamera, isPhotoId } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return isPhotoId(id) ? callCamera(`/photos/${id}/thumbnail`) : badRequest();
});
