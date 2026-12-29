import { badRequest, callCamera, isPhotoId } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isPhotoId(id)) return badRequest();
  const response = await callCamera(`/event-images/${id}`);
  // Unlike a guest's photo: kept, so the start screen does not flicker or depend on the database.
  if (response.ok) response.headers.set("cache-control", "private, max-age=31536000, immutable");
  return response;
});
