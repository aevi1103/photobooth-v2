import { LookThumbnail } from "@/features/filters/components/look-thumbnail";
import { findFilter, withBrightness } from "@/features/filters/lib/look";
import type { LookPicture } from "@/features/filters/lib/photo-picture";
import { useBoothStore } from "../stores/booth-store";

type Props = { filter: string; picture: LookPicture };

export function FilterCard({ filter, picture }: Props) {
  const { filters, brightness } = useBoothStore((state) => state.settings);
  return (
    <div role="img" aria-label="Your photo" className="size-full">
      <LookThumbnail
        picture={picture}
        look={withBrightness(findFilter(filter, filters), brightness)}
        maxEdge={1600}
        className="size-full rounded-none"
      />
    </div>
  );
}
