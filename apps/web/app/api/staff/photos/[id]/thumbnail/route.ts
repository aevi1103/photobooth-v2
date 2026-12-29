import { staffOnly } from "@/features/staff/lib/staff-only";
import { badRequest, callCamera, isPhotoId } from "@/lib/camera-client";

export const GET = staffOnly(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return isPhotoId(id) ? callCamera(`/photos/${id}/thumbnail`) : badRequest();
});
