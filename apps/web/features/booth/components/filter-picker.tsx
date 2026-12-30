"use client";

import { cn } from "cn";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LookThumbnail } from "@/features/filters/components/look-thumbnail";
import { findFilter, guestFilters, withBrightness } from "@/features/filters/lib/look";
import { loadPhotoPicture } from "@/features/filters/lib/photo-picture";
import { useResource } from "@/hooks/use-resource";
import { isUpright } from "@/lib/orientation";
import type { GuestSettings } from "../types/guest-settings";

type Props = {
  labelledBy: string;
  photoId: string;
  settings: GuestSettings;
  filter: string;
  disabled: boolean;
  onPick: (filter: string) => void;
};

const showPicked = (list: HTMLDivElement | null) =>
  list?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });

export function FilterPicker(props: Props) {
  const { labelledBy, photoId, settings, filter, disabled, onPick } = props;
  const { value: sample } = useResource(
    () => loadPhotoPicture(`/api/photos/${photoId}/thumbnail`),
    (loaded) => loaded.destroy(),
  );
  return (
    <div
      ref={showPicked}
      data-scrolls
      className="-m-1 overflow-y-auto p-1 [mask-image:linear-gradient(to_top,transparent,black_4rem)] [scrollbar-width:none]"
    >
      <ToggleGroup
        aria-labelledby={labelledBy}
        value={[filter]}
        onValueChange={([picked]) => picked && onPick(picked)}
        disabled={disabled}
        className="grid w-full grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] items-stretch gap-3 pb-16"
      >
        {guestFilters(settings).map(({ id, name }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            variant="outline"
            className="h-auto min-w-0 flex-col justify-start gap-2 rounded-lg bg-background/70 p-2 text-xl leading-tight whitespace-normal aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            <LookThumbnail
              picture={sample}
              look={withBrightness(findFilter(id, settings.filters), settings.brightness)}
              className={cn(
                "h-auto w-full",
                isUpright(settings.orientation) ? "aspect-square" : "aspect-3/2",
              )}
            />
            <span className="grid min-h-12 max-w-full grow place-items-center text-balance break-words">
              {name}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
