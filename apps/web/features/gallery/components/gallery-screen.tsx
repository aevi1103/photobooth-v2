"use client";

import { ErrorAlert } from "@/components/error-alert";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { currentEvent } from "../lib/event-choice";
import { useGalleryStore } from "../stores/gallery-store";
import { GalleryContent } from "./gallery-content";
import { GalleryHeader } from "./gallery-header";

export function GalleryScreen({ onLeave }: { onLeave: () => void }) {
  const data = useGalleryStore((state) => state.data);
  const unreachable = useGalleryStore((state) => state.unreachable);
  useMountEffect(useGalleryStore((state) => state.watch));
  return (
    <main className="flex h-dvh flex-col gap-4 overflow-hidden p-6 select-none">
      <GalleryHeader
        sharing={data?.sharing}
        eventTitle={data ? currentEvent(data.events)?.title : ""}
        onLeave={onLeave}
      />
      {unreachable && <ErrorAlert>{unreachable}</ErrorAlert>}
      {data?.sharing.error && <ErrorAlert>{data.sharing.error}</ErrorAlert>}
      {data && <GalleryContent data={data} />}
    </main>
  );
}
