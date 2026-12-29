import { badRequest, callCamera, isPhotoId } from "@/lib/camera-client";
import { FILTERS } from "@/lib/filters";
import { guarded } from "@/lib/guard";

export const PUT = guarded(async (request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const filter = new URL(request.url).searchParams.get("filter");
  if (!isPhotoId(id) || !FILTERS.some((known) => known.id === filter)) return badRequest();
  return callCamera(`/photos/${id}/filtered?filter=${filter}`, { method: "PUT", body: request.body, duplex: "half" });
});
