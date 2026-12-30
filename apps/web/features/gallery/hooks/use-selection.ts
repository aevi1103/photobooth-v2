import { useState } from "react";
import type { Photo } from "../types/photo";

export function useSelection(photos: Photo[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  return {
    photos: photos.filter((photo) => ids.has(photo.id)),
    has: (id: string) => ids.has(id),
    toggle: (id: string) =>
      setIds((current) =>
        current.has(id)
          ? new Set([...current].filter((other) => other !== id))
          : new Set([...current, id]),
      ),
    selectAll: () => setIds(new Set(photos.map((photo) => photo.id))),
    clear: () => setIds(new Set()),
  };
}

export type Selection = ReturnType<typeof useSelection>;
