import { loadEvents } from "@/features/event/services/events-api";
import type { ListedEvent } from "@/features/event/types/event";
import { isRefused, type Refused, staffRequest } from "@/lib/staff-request";
import type { Photo } from "../types/photo";
import type { Sharing } from "../types/sharing";

export type GalleryData = { photos: Photo[]; events: ListedEvent[]; sharing: Sharing };

export async function loadGallery(): Promise<GalleryData | Refused> {
  const [photos, events, sharing] = await Promise.all([
    staffRequest<Photo[]>("gallery"),
    loadEvents(),
    staffRequest<Sharing>("sharing"),
  ]);
  if (isRefused(photos)) return photos;
  if (isRefused(events)) return events;
  if (isRefused(sharing)) return sharing;
  return { photos, events, sharing };
}

export const movePhotos = (ids: string[], eventId: string | null) =>
  staffRequest<null>("photos/event", "PUT", { ids, event_id: eventId });

export const uploadPhotos = (ids: string[]) =>
  staffRequest<null>("photos/cloud", "PUT", { ids, cloud: "upload" });

export const removeFromCloud = (ids: string[]) =>
  staffRequest<null>("photos/cloud", "PUT", { ids, cloud: "leave-out" });

export const shareEvent = (id: string, days: number) =>
  staffRequest<{ url: string }>(`events/${id}/share`, "POST", { days });

export const stopSharing = (id: string) => staffRequest<null>(`events/${id}/share`, "DELETE");

export const sharePhotoLink = (id: string) =>
  staffRequest<{ url: string }>(`photos/${id}/share`, "POST");
