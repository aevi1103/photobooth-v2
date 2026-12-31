import { isRefused } from "@/lib/staff-request";
import { useShownPhotos } from "../hooks/use-shown-photos";
import { eventOptions, likelyEvent, NO_EVENT } from "../lib/event-choice";
import { type GalleryData, movePhotos, shareEvent, uploadPhotos } from "../services/gallery-api";
import { type GalleryDialogName, useGalleryStore } from "../stores/gallery-store";
import { ChooseEventDialog } from "./choose-event-dialog";
import { ShareDialog } from "./share-dialog";

type Props = { name: GalleryDialogName; data: GalleryData };

export function GalleryDialog({ name, data }: Props) {
  const { events, sharing } = data;
  const { selected } = useShownPhotos();
  const choice = useGalleryStore((state) => state.choice);
  const working = useGalleryStore((state) => state.working);
  const error = useGalleryStore((state) => state.error);
  const change = useGalleryStore((state) => state.change);
  const select = useGalleryStore((state) => state.select);
  const close = useGalleryStore((state) => state.closeDialog);
  const isShared = (event: string) => sharing.shares.some((share) => share.event_id === event);

  if (name === "share") {
    return (
      <ShareDialog
        title={events.find((event) => event.id === choice)?.title ?? "event"}
        replacesLink={isShared(choice)}
        working={working}
        error={error}
        onShare={async (days) => (await change(() => shareEvent(choice, days)))?.answer.url ?? null}
        onClose={close}
      />
    );
  }

  const ids = selected.map((photo) => photo.id);
  const count = `${ids.length} ${ids.length === 1 ? "photo" : "photos"}`;
  const uploads = name === "upload";
  const explainUpload = (event: string) => {
    if (event === NO_EVENT) return "Stored online. Customers do not see photos without an event.";
    return isShared(event)
      ? "Whoever has this event's link sees them."
      : "Stored online. Customers see them once you share this event.";
  };
  const moveAndUpload = async (event: string) => {
    const moved = await movePhotos(ids, event === NO_EVENT ? null : event);
    return uploads && !isRefused(moved) ? uploadPhotos(ids) : moved;
  };

  return (
    <ChooseEventDialog
      title={uploads ? `Upload ${count}` : `Move ${count}`}
      confirm={uploads ? "Upload" : "Move"}
      explain={uploads ? explainUpload : () => "They leave their old event and its customer link."}
      options={eventOptions(events)}
      first={likelyEvent(selected, events)}
      working={working}
      error={error}
      onConfirm={async (event) => {
        if (!(await change(() => moveAndUpload(event)))) return;
        select([]);
        close();
      }}
      onClose={close}
    />
  );
}
