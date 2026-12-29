import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { guestFilters } from "@/features/filters/lib/look";
import type { BoothLook } from "@/features/filters/types/look";

type Props = {
  labelledBy: string;
  settings: BoothLook;
  filter: string;
  disabled: boolean;
  onPick: (filter: string) => void;
};

const showPicked = (strip: HTMLDivElement | null) =>
  strip
    ?.querySelector('[aria-pressed="true"]')
    ?.scrollIntoView({ inline: "center", block: "nearest" });

export function FilterPicker({ labelledBy, settings, filter, disabled, onPick }: Props) {
  return (
    <div
      ref={showPicked}
      data-scrolls
      className="-mr-6 -ml-1 overflow-x-auto p-1 [mask-image:linear-gradient(to_left,transparent,black_6rem)] [scrollbar-width:none]"
    >
      <ToggleGroup
        aria-labelledby={labelledBy}
        value={[filter]}
        onValueChange={([picked]) => picked && onPick(picked)}
        disabled={disabled}
        className="grid w-max auto-cols-[minmax(9rem,max-content)] grid-flow-col grid-rows-2 pr-24"
      >
        {guestFilters(settings).map(({ id, name }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            variant="outline"
            className="h-16 px-4 text-xl whitespace-nowrap aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
