import { ContextMenuItem } from "@photobooth/photos/context-menu";
import { PhotoGallery } from "@photobooth/photos/photo-gallery";
import { QrCode } from "lucide-react";
import { usePhotoCode } from "../hooks/use-photo-code";
import type { Selection } from "../hooks/use-selection";
import { galleryPhoto } from "../lib/gallery-photo";
import type { Photo } from "../types/photo";
import type { Sharing } from "../types/sharing";
import { PhotoCodeDialog } from "./photo-code-dialog";
import { PhotoOverlay } from "./photo-overlay";

type Props = {
  photos: Photo[];
  sharing: Sharing;
  selection: Selection;
  onSignedOut: () => void;
};

export function GalleryPhotos({ photos, sharing, selection, onSignedOut }: Props) {
  const { code, show, close } = usePhotoCode(onSignedOut);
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
            selected={selection.has(id)}
            state={sharing.photos[id]}
            onToggle={() => selection.toggle(id)}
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
