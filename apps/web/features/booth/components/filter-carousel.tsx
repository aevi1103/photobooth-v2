import { DepthCarousel } from "@/components/ui/depth-carousel";
import { guestFilters } from "@/features/filters/lib/look";
import type { LookPicture } from "@/features/filters/lib/photo-picture";
import { isNearCard } from "../lib/near-card";
import { useBoothStore } from "../stores/booth-store";
import { FilterCard } from "./filter-card";

type Props = {
  picture: LookPicture;
  filter: string;
  upright: boolean;
  disabled: boolean;
  onPick: (filter: string) => void;
};

export function FilterCarousel(props: Props) {
  const { picture, filter, upright, disabled, onPick } = props;
  const settings = useBoothStore((state) => state.settings);
  const filters = guestFilters(settings);
  const current = filters.findIndex(({ id }) => id === filter);
  const items = filters.map(({ id }, index) => ({
    id,
    content: isNearCard(index, current, filters.length) && (
      <FilterCard filter={id} picture={picture} />
    ),
  }));

  return (
    <div inert={disabled} className="grid size-full grid-rows-[minmax(0,1fr)_auto] gap-4">
      <DepthCarousel
        items={items}
        label="Filters"
        previousLabel="Previous filter"
        nextLabel="Next filter"
        defaultIndex={current}
        onChange={(index) => onPick(filters[index].id)}
        cardWidth={upright ? 800 : 1200}
        cardHeight={upright ? 1200 : 800}
        depth={260}
        spread={260}
        tilt={12}
        visibleCards={2}
        falloff={0.1}
        blur={0}
        duration={500}
      />
      <p aria-live="polite" className="text-center text-3xl font-medium">
        {filters[current].name}
      </p>
    </div>
  );
}
