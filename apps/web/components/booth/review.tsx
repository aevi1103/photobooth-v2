"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FILTERS } from "@/lib/filters";
import { type BoothLook, findFilter, withBrightness } from "@/lib/look";
import { createRenderer } from "@/lib/render";

type Props = {
  id: string;
  filter: string;
  look: BoothLook;
  saving: boolean;
  canRetake: boolean;
  onPick: (filter: string) => void;
  onRetake: () => void;
  onDone: () => void;
  onSaved: () => void;
};

type Loaded = { image: ImageBitmap; renderer: ReturnType<typeof createRenderer> };

async function load(id: string, canvas: HTMLCanvasElement): Promise<Loaded> {
  const response = await fetch(`/api/photos/${id}/original`);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return { image: await createImageBitmap(await response.blob()), renderer: createRenderer(canvas) };
}

async function save(id: string, filter: string, jpeg: Blob) {
  for (let tries = 1; tries <= 3; tries++) {
    try {
      const response = await fetch(`/api/photos/${id}/filtered?filter=${filter}`, { method: "PUT", body: jpeg });
      if (response.ok) return;
      console.error(`save ${id}: ${response.status}`);
    } catch (error) {
      console.error(`save ${id}:`, error);
    }
  }
}

export function Review({ id, filter, look, saving, canRetake, onPick, onRetake, onDone, onSaved }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const loading = useRef<Promise<Loaded>>(null);
  const [photo, setPhoto] = useState<Loaded | "failed" | null>(null);
  const picture = useMemo(() => withBrightness(findFilter(filter, look.filters), look.brightness), [filter, look]);

  useEffect(() => {
    // A canvas cannot be used again once its renderer is destroyed, so each load gets a new one.
    const canvas = document.createElement("canvas");
    canvas.className = "size-full object-contain";
    frame.current?.append(canvas);
    let left = false;
    const promise = load(id, canvas);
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
        ({ image, renderer }) => {
          image.close();
          renderer.destroy();
        },
        () => {},
      );
    };
  }, [id]);

  useEffect(() => {
    if (photo && photo !== "failed") photo.renderer.draw(photo.image, picture);
  }, [photo, picture]);

  useEffect(() => {
    if (!saving) return;
    let left = false;
    (async () => {
      try {
        const { image, renderer } = await loading.current!;
        renderer.draw(image, picture);
        await save(id, filter, await renderer.toJpeg());
      } catch (error) {
        console.error("save:", error);
      }
      // The original is already safe, so the guest is thanked either way.
      if (!left) onSaved();
    })();
    return () => {
      left = true;
    };
  }, [saving, id, filter, picture, onSaved]);

  return (
    <div className="absolute inset-0 grid grid-rows-[minmax(0,1fr)_auto] gap-6 bg-background p-6">
      <div ref={frame} className="relative min-h-0">
        {photo === "failed" && (
          // The filters could not start: show the photo itself.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/photos/${id}/original`} alt="Your photo" className="absolute inset-0 size-full object-contain" />
        )}
        {(!photo || saving) && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner className="size-20" />
          </div>
        )}
      </div>
      <div className="grid min-w-0 gap-3">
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
            {[...FILTERS, ...look.filters].map(({ id: value, name }) => (
              <ToggleGroupItem
                key={value}
                value={value}
                variant="outline"
                className="h-16 px-4 text-xl whitespace-nowrap aria-pressed:bg-foreground aria-pressed:text-background"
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
