"use client";

import { useState } from "react";
import { CollageDialog } from "@/features/collage/components/collage-dialog";
import type { Photo } from "../types/staff";
import { PhotoTile } from "./photo-tile";

export function PhotoGrid({ photos, takesCollages }: { photos: Photo[]; takesCollages: boolean }) {
  const [openedId, setOpenedId] = useState<string | null>(null);
  return (
    <>
      <ul aria-label="Newest photos" className="grid h-full min-h-0 grid-cols-4 grid-rows-3 gap-3">
        {photos.map((photo) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            expectsFilteredCopy={!takesCollages}
            onOpen={() => setOpenedId(photo.id)}
          />
        ))}
      </ul>
      {openedId && <CollageDialog id={openedId} onClose={() => setOpenedId(null)} />}
    </>
  );
}
