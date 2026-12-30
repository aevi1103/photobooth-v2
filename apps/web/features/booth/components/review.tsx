"use client";

import { cn } from "cn";
import { useId } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Waves } from "@/components/waves";
import { isCollage } from "@/features/collage/lib/collage";
import { LookCanvas } from "@/features/filters/components/look-canvas";
import { defaultFilter, findFilter, withBrightness } from "@/features/filters/lib/look";
import { useResource } from "@/hooks/use-resource";
import { isUpright } from "@/lib/orientation";
import type { Event, State } from "../lib/booth-machine";
import { loadGuestPicture } from "../lib/guest-picture";
import type { GuestSettings } from "../types/guest-settings";
import { FilterPicker } from "./filter-picker";
import { ReviewActions } from "./review-actions";
import { SavePicture } from "./save-picture";

type Props = {
  state: Extract<State, { name: "review" | "saving" }>;
  settings: GuestSettings;
  dispatch: (event: Event) => void;
};

export function Review({ state, settings, dispatch }: Props) {
  const { ids } = state;
  const filter = state.filter ?? defaultFilter(settings);
  const titleId = useId();
  const { status, value: picture } = useResource(
    () => loadGuestPicture(ids, settings),
    (loaded) => loaded.destroy(),
  );
  const look = withBrightness(findFilter(filter, settings.filters), settings.brightness);
  const onPrint = isCollage(ids, settings.collage);
  const tall = onPrint || isUpright(settings.orientation);
  const saving = state.name === "saving";

  return (
    <div
      className={cn(
        "absolute inset-0 grid grid-rows-[minmax(0,1fr)] gap-6 bg-background p-6",
        tall
          ? "grid-cols-[auto_minmax(0,1fr)]"
          : "grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_34rem]",
      )}
    >
      <div className="absolute inset-0">
        <Waves />
      </div>
      <div className={cn("relative min-h-0", tall && "aspect-2/3 h-full")}>
        {picture && <LookCanvas picture={picture} look={look} label="Your photo" />}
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
      <div className="relative grid min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-4">
        <h1 id={titleId} className="font-heading text-3xl font-bold">
          Pick a filter
        </h1>
        <FilterPicker
          labelledBy={titleId}
          photoId={ids[0]}
          settings={settings}
          filter={filter}
          disabled={saving || status === "failed"}
          onPick={(picked) => dispatch({ type: "PICK", filter: picked })}
        />
        <ReviewActions
          canRetake={state.name === "review" && !state.retakeUsed}
          saving={saving}
          onRetake={() => dispatch({ type: "RETAKE", id: crypto.randomUUID() })}
          onDone={() => dispatch({ type: "DONE" })}
        />
      </div>
    </div>
  );
}
