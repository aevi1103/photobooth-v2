import { photosOf } from "../lib/event-choice";
import { useGalleryStore } from "../stores/gallery-store";

export function useShownPhotos() {
  const data = useGalleryStore((state) => state.data);
  const choice = useGalleryStore((state) => state.choice);
  const selectedIds = useGalleryStore((state) => state.selectedIds);
  const photos = photosOf(data?.photos ?? [], choice);
  return { photos, selected: photos.filter((photo) => selectedIds.has(photo.id)) };
}
