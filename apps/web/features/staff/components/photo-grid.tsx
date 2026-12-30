"use client";

import { PhotoDialog } from "@photobooth/photos/photo-dialog";
import { useState } from "react";
import { galleryPhoto } from "@/features/gallery/lib/gallery-photo";
import type { Photo } from "@/features/gallery/types/photo";
import { PhotoTile } from "./photo-tile";

export function PhotoGrid({ photos, takesCollages }: { photos: Photo[]; takesCollages: boolean }) {
  const [opened, setOpened] = useState<Photo | null>(null);
  return (
    <>
      <ul aria-label="Newest photos" className="grid h-full min-h-0 grid-cols-4 grid-rows-3 gap-3">
        {photos.map((photo) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            expectsFilteredCopy={!takesCollages}
            onOpen={() => setOpened(photo)}
          />
        ))}
      </ul>
      {opened && <PhotoDialog photo={galleryPhoto(opened)} onClose={() => setOpened(null)} />}
    </>
  );
}
