import { LookThumbnail } from "@/features/filters/components/look-thumbnail";
import { findFilter, withBrightness } from "@/features/filters/lib/look";
import type { LookPicture } from "@/features/filters/lib/photo-picture";
import type { GuestSettings } from "../types/guest-settings";

type Props = { filter: string; picture: LookPicture; settings: GuestSettings };

export function FilterCard({ filter, picture, settings }: Props) {
  return (
    <div role="img" aria-label="Your photo" className="size-full">
      <LookThumbnail
        picture={picture}
        look={withBrightness(findFilter(filter, settings.filters), settings.brightness)}
        maxEdge={1600}
        className="size-full rounded-none"
      />
    </div>
  );
}
