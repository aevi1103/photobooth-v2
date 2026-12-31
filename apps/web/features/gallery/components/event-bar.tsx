import { Choice } from "@/components/choice";
import { ALL, eventOptions, NO_EVENT } from "../lib/event-choice";
import { whyNotShare } from "../lib/sharing-status";
import { type GalleryData, stopSharing } from "../services/gallery-api";
import { useGalleryStore } from "../stores/gallery-store";
import { ShareStatus } from "./share-status";

export function EventBar({ data }: { data: GalleryData }) {
  const { events, sharing } = data;
  const choice = useGalleryStore((state) => state.choice);
  const working = useGalleryStore((state) => state.working);
  const choose = useGalleryStore((state) => state.choose);
  const change = useGalleryStore((state) => state.change);
  const openDialog = useGalleryStore((state) => state.openDialog);
  const isEvent = choice !== ALL && choice !== NO_EVENT;
  const reason = whyNotShare(sharing);
  return (
    <div className="flex items-end gap-4">
      <div className="mr-auto w-96">
        <Choice
          name="Event"
          value={choice}
          options={{ [ALL]: "All photos", ...eventOptions(events) }}
          onChange={choose}
        />
      </div>
      <div className="flex min-h-16 items-center gap-4">
        {reason && <p className="text-lg text-muted-foreground">{reason}</p>}
        {!isEvent && !reason && (
          <p className="text-lg text-muted-foreground">Choose an event to share it.</p>
        )}
        {isEvent && (
          <ShareStatus
            key={choice}
            share={sharing.shares.find((share) => share.event_id === choice)}
            disabled={working || reason !== null}
            onShare={() => openDialog("share")}
            onTurnOff={() => change(() => stopSharing(choice))}
          />
        )}
      </div>
    </div>
  );
}
