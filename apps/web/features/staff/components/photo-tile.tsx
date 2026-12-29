import { Badge } from "@/components/ui/badge";
import { formatTime } from "../lib/format-time";
import type { Photo } from "../types/staff";

const KIND_NAMES = { guest: "", staff: "Staff", recovered: "Recovered", collage: "Collage" };

type Props = { photo: Photo; expectsFilteredCopy: boolean; onOpen: () => void };

export function PhotoTile({ photo, expectsFilteredCopy, onOpen }: Props) {
  const takenAt = formatTime(photo.created_at);
  const kindName = KIND_NAMES[photo.kind];
  const lacksFilteredCopy = photo.kind === "guest" && !photo.filter && expectsFilteredCopy;
  return (
    <li className="relative min-h-0 overflow-hidden rounded-md bg-card">
      <img
        src={`/api/staff/photos/${photo.id}/thumbnail?${photo.filter ?? ""}`}
        alt={`Photo taken at ${takenAt}`}
        className="size-full object-cover"
      />
      <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1">
        <Badge variant="secondary">{takenAt}</Badge>
        {kindName && <Badge>{kindName}</Badge>}
        {lacksFilteredCopy && <Badge>No filtered copy</Badge>}
      </div>
      {photo.kind === "collage" && (
        <button
          type="button"
          aria-label={`Collage taken at ${takenAt}`}
          onClick={onOpen}
          className="absolute inset-0 rounded-md outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
        />
      )}
    </li>
  );
}
