"use client";

import { useState } from "react";
import type { Photo } from "../types/staff";
import { PhotoDialog } from "./photo-dialog";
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
      {opened && <PhotoDialog photo={opened} onClose={() => setOpened(null)} />}
    </>
  );
}
