"use client";

import { Spinner } from "@/components/ui/spinner";
import { Waves } from "@/components/waves";
import { isCollage } from "@/features/collage/lib/collage";
import { defaultFilter, findFilter, withBrightness } from "@/features/filters/lib/look";
import { useResource } from "@/hooks/use-resource";
import { isLandscape, isUpright } from "@/lib/orientation";
import type { State } from "../lib/booth-machine";
import { loadGuestPicture } from "../lib/guest-picture";
import { useBoothStore } from "../stores/booth-store";
import { FilterCarousel } from "./filter-carousel";
import { ReviewActions } from "./review-actions";
import { SavePicture } from "./save-picture";

type Props = { screen: Extract<State, { name: "review" | "saving" }> };

export function Review({ screen }: Props) {
  const { ids } = screen;
  const settings = useBoothStore((state) => state.settings);
  const dispatch = useBoothStore((state) => state.dispatch);
  const filter = screen.filter ?? defaultFilter(settings);
  const { status, value: picture } = useResource(
    () => loadGuestPicture(ids, settings),
    (loaded) => loaded.destroy(),
  );
  const look = withBrightness(findFilter(filter, settings.filters), settings.brightness);
  const onPrint = isCollage(ids, settings.collage);
  const saving = screen.name === "saving";

  return (
    <div className="absolute inset-0 grid grid-rows-[auto_minmax(0,1fr)_auto] gap-4 bg-background p-6">
      <div className="absolute inset-0">
        <Waves />
      </div>
      <h1 className="relative text-center font-heading text-3xl font-bold">Pick a filter</h1>
      <div className="relative min-h-0">
        {picture && (
          <FilterCarousel
            picture={picture.preview}
            filter={filter}
            upright={
              onPrint ? !isLandscape(picture.preview.canvas) : isUpright(settings.orientation)
            }
            disabled={saving}
            onPick={(picked) => dispatch({ type: "PICK", filter: picked })}
          />
        )}
        {status === "failed" && (
          <img
            src={`/api/photos/${ids[0]}/original`}
            alt="Your photo"
            className="absolute inset-0 size-full object-contain"
          />
        )}
        {(status === "loading" || saving) && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner className="size-20" />
          </div>
        )}
      </div>
      {saving && status !== "loading" && (
        <SavePicture
          picture={picture}
          look={look}
          filter={filter}
          shots={onPrint ? ids : []}
          onSaved={(id) => dispatch({ type: "SAVED", id })}
        />
      )}
      <div className="relative mx-auto w-full max-w-2xl">
        <ReviewActions
          canRetake={screen.name === "review" && !screen.retakeUsed}
          saving={saving}
          onRetake={() => dispatch({ type: "RETAKE", id: crypto.randomUUID() })}
          onDone={() => dispatch({ type: "DONE" })}
        />
      </div>
    </div>
  );
}
