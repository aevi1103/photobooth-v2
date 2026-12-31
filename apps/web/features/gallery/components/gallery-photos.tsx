import { ContextMenuItem } from "@photobooth/photos/context-menu";
import { PhotoGallery } from "@photobooth/photos/photo-gallery";
import { QrCode } from "lucide-react";
import { usePhotoCode } from "../hooks/use-photo-code";
import { useShownPhotos } from "../hooks/use-shown-photos";
import { galleryPhoto } from "../lib/gallery-photo";
import { useGalleryStore } from "../stores/gallery-store";
import type { Sharing } from "../types/sharing";
import { PhotoCodeDialog } from "./photo-code-dialog";
import { PhotoOverlay } from "./photo-overlay";

export function GalleryPhotos({ sharing }: { sharing: Sharing }) {
  const { photos } = useShownPhotos();
  const selectedIds = useGalleryStore((state) => state.selectedIds);
  const toggle = useGalleryStore((state) => state.toggle);
  const { code, show, close } = usePhotoCode();
  const shown = photos.map(galleryPhoto);
  const labels = new Map(shown.map((photo) => [photo.id, photo.label]));

  if (!photos.length) {
    return <p className="m-auto text-2xl text-muted-foreground">No photos here yet</p>;
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <PhotoGallery
        photos={shown}
        overlay={(id) => (
          <PhotoOverlay
            label={labels.get(id) ?? ""}
            selected={selectedIds.has(id)}
            state={sharing.photos[id]}
            onToggle={() => toggle(id)}
          />
        )}
        extraItems={({ id }) =>
          sharing.online && (
            <ContextMenuItem className="h-14 px-4 text-lg [&_svg]:size-5!" onClick={() => show(id)}>
              <QrCode aria-hidden />
              QR code
            </ContextMenuItem>
          )
        }
      />
      {code && <PhotoCodeDialog code={code} onClose={close} />}
    </div>
  );
}
