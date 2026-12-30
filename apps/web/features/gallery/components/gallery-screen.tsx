"use client";

import { ErrorAlert } from "@/components/error-alert";
import { useGallery } from "../hooks/use-gallery";
import { currentEvent } from "../lib/event-choice";
import { GalleryContent } from "./gallery-content";
import { GalleryHeader } from "./gallery-header";

type Props = { onSignedOut: () => void; onLeave: () => void };

export function GalleryScreen({ onSignedOut, onLeave }: Props) {
  const gallery = useGallery(onSignedOut);
  const { data, unreachable } = gallery;
  return (
    <main className="flex h-dvh flex-col gap-4 overflow-hidden p-6 select-none">
      <GalleryHeader
        sharing={data?.sharing}
        eventTitle={data ? currentEvent(data.events)?.title : ""}
        onLeave={onLeave}
      />
      {unreachable && <ErrorAlert>{unreachable}</ErrorAlert>}
      {data?.sharing.error && <ErrorAlert>{data.sharing.error}</ErrorAlert>}
      {data && <GalleryContent gallery={gallery} data={data} onSignedOut={onSignedOut} />}
    </main>
  );
}
