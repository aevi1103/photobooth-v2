import { Badge } from "@/components/ui/badge";
import { thumbnailPath } from "@/features/gallery/lib/gallery-photo";
import type { Photo } from "@/features/gallery/types/photo";
import { formatTime } from "../lib/format-time";

const KIND_NAMES = { guest: "", staff: "Staff", recovered: "Recovered", collage: "Collage" };

type Props = { photo: Photo; expectsFilteredCopy: boolean; onOpen: () => void };

export function PhotoTile({ photo, expectsFilteredCopy, onOpen }: Props) {
  const takenAt = formatTime(photo.created_at);
  const kindName = KIND_NAMES[photo.kind];
  const lacksFilteredCopy = photo.kind === "guest" && !photo.filter && expectsFilteredCopy;
  return (
    <li className="group relative min-h-0 overflow-hidden rounded-md bg-card">
      <img
        src={thumbnailPath(photo)}
        alt={`Photo taken at ${takenAt}`}
        className="size-full object-cover group-hover:scale-110 motion-safe:transition-transform motion-safe:duration-300"
      />
      <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1">
        <Badge variant="secondary">{takenAt}</Badge>
        {kindName && <Badge>{kindName}</Badge>}
        {lacksFilteredCopy && <Badge>No filtered copy</Badge>}
      </div>
      <button
        type="button"
        aria-label={`${photo.kind === "collage" ? "Collage" : "Photo"} taken at ${takenAt}`}
        onClick={onOpen}
        className="absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
      />
    </li>
  );
}
