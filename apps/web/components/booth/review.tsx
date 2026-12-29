"use client";

import { cn } from "cn";
import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { GuestSettings } from "@/lib/booth-settings";
import { drawCollage, loadTitleFont, PAPER } from "@/lib/collage";
import type { Look } from "@/lib/filters";
import { findFilter, guestFilters, withBrightness } from "@/lib/look";
import { createRenderer, toJpeg } from "@/lib/render";

type Props = {
  /** More than one makes a collage. */
  ids: string[];
  filter: string;
  look: GuestSettings;
  saving: boolean;
  canRetake: boolean;
  onPick: (filter: string) => void;
  onRetake: () => void;
  onDone: () => void;
  onSaved: () => void;
};

/** What the guest sees and gets: one photo, or several on one print. */
type Picture = { draw: (look: Look) => void; toJpeg: () => Promise<Blob>; destroy: () => void };

const COLLAGE_PHOTO_WIDTH = 1800; // enough for the largest place on a print, and quick to filter again

async function loadPhoto(id: string, options?: ImageBitmapOptions) {
  const response = await fetch(`/api/photos/${id}/original`);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return createImageBitmap(await response.blob(), options);
}

async function load(
  ids: string[],
  canvas: HTMLCanvasElement,
  { collage, event }: GuestSettings,
): Promise<Picture> {
  if (ids.length === 1) {
    const image = await loadPhoto(ids[0]);
    const renderer = createRenderer(canvas);
    return {
      draw: (look) => renderer.draw(image, look),
      toJpeg: renderer.toJpeg,
      destroy() {
        image.close();
        renderer.destroy();
      },
    };
  }
  const images: ImageBitmap[] = [];
  // One at a time: a full-size photo takes 100 MB while it is opened.
  for (const id of ids)
    images.push(await loadPhoto(id, { resizeWidth: COLLAGE_PHOTO_WIDTH, resizeQuality: "high" }));
  const font = await loadTitleFont(event.title);
  const filtered = document.createElement("canvas");
  const renderer = createRenderer(filtered);
  Object.assign(canvas, PAPER);
  const context = canvas.getContext("2d")!;
  return {
    draw(look) {
      const photo = (index: number) => {
        renderer.draw(images[index], look);
        return filtered;
      };
      drawCollage(context, photo, collage, event.title, font);
    },
    toJpeg: () => toJpeg(canvas),
    destroy() {
      images.forEach((image) => image.close());
      renderer.destroy();
    },
  };
}

async function save(path: string, jpeg: Blob) {
  for (let tries = 1; tries <= 3; tries++) {
    try {
      const response = await fetch(path, { method: "PUT", body: jpeg });
      if (response.ok) return;
      console.error(`save ${path}: ${response.status}`);
    } catch (error) {
      console.error(`save ${path}:`, error);
    }
  }
}

export function Review({
  ids,
  filter,
  look,
  saving,
  canRetake,
  onPick,
  onRetake,
  onDone,
  onSaved,
}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const loading = useRef<Promise<Picture>>(null);
  const [photo, setPhoto] = useState<Picture | "failed" | null>(null);
  const collage = ids.length > 1;
  const [collageId] = useState(() => crypto.randomUUID());
  const picture = useMemo(
    () => withBrightness(findFilter(filter, look.filters), look.brightness),
    [filter, look],
  );

  useEffect(() => {
    // A canvas cannot be used again once its renderer is destroyed, so each load gets a new one.
    const canvas = document.createElement("canvas");
    canvas.className = "size-full object-contain";
    frame.current?.append(canvas);
    let left = false;
    const promise = load(ids, canvas, look);
    loading.current = promise;
    promise.then(
      (loaded) => !left && setPhoto(loaded),
      (error) => {
        console.error("review:", error);
        if (!left) setPhoto("failed");
      },
    );
    return () => {
      left = true;
      canvas.remove();
      promise.then(
        (loaded) => loaded.destroy(),
        () => {},
      );
    };
  }, [ids, look]);

  useEffect(() => {
    if (photo && photo !== "failed") photo.draw(picture);
  }, [photo, picture]);

  useEffect(() => {
    if (!saving) return;
    let left = false;
    (async () => {
      try {
        const loaded = await loading.current!;
        loaded.draw(picture);
        const path = collage ? `/api/collages/${collageId}` : `/api/photos/${ids[0]}/filtered`;
        await save(`${path}?filter=${filter}`, await loaded.toJpeg());
      } catch (error) {
        console.error("save:", error);
      }
      // The original is already safe, so the guest is thanked either way.
      if (!left) onSaved();
    })();
    return () => {
      left = true;
    };
  }, [saving, ids, collage, collageId, filter, picture, onSaved]);

  return (
    // A collage is tall, so it gets the whole height and the filters go beside it.
    <div
      className={cn(
        "absolute inset-0 grid gap-6 bg-background p-6",
        collage
          ? "grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]"
          : "grid-rows-[minmax(0,1fr)_auto]",
      )}
    >
      <div ref={frame} className={cn("relative min-h-0", collage && "aspect-2/3 h-full")}>
        {photo === "failed" && (
          // The filters could not start: show the photo itself.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/photos/${ids[0]}/original`}
            alt="Your photo"
            className="absolute inset-0 size-full object-contain"
          />
        )}
        {(!photo || saving) && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner className="size-20" />
          </div>
        )}
      </div>
      <div className={cn("grid min-w-0 gap-3", collage && "self-end")}>
        <div className="flex items-end justify-between gap-6">
          <h1 id="filters" className="font-heading text-3xl font-bold">
            Pick a filter
          </h1>
          <div className="flex shrink-0 gap-4">
            {canRetake && (
              <Button variant="secondary" size="touch" disabled={saving} onClick={onRetake}>
                <RotateCcw aria-hidden />
                Retake
              </Button>
            )}
            <Button size="touch" disabled={saving} onClick={onDone}>
              Done
            </Button>
          </div>
        </div>
        {/* Swiped sideways. The faded edge shows that there is more, and the padding keeps the last filter clear of it. */}
        <div
          data-scrolls
          className="-mr-6 -ml-1 overflow-x-auto p-1 [mask-image:linear-gradient(to_left,transparent,black_6rem)] [scrollbar-width:none]"
        >
          <ToggleGroup
            aria-labelledby="filters"
            value={[filter]}
            onValueChange={([picked]) => picked && onPick(picked)}
            disabled={saving || photo === "failed"}
            className="grid w-max auto-cols-[minmax(9rem,max-content)] grid-flow-col grid-rows-2 pr-24"
          >
            {guestFilters(look).map(({ id: value, name }) => (
              <ToggleGroupItem
                key={value}
                value={value}
                variant="outline"
                className="h-16 px-4 text-xl whitespace-nowrap aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
    </div>
  );
}
