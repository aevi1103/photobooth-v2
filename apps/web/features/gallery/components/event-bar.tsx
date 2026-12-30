import { Choice } from "@/components/choice";
import { ALL, eventOptions, NO_EVENT } from "../lib/event-choice";
import { whyNotShare } from "../lib/sharing-status";
import type { GalleryData } from "../services/gallery-api";
import { ShareStatus } from "./share-status";

type Props = {
  data: GalleryData;
  choice: string;
  working: boolean;
  onChoose: (choice: string) => void;
  onShare: () => void;
  onTurnOff: () => void;
};

export function EventBar({ data, choice, working, onChoose, onShare, onTurnOff }: Props) {
  const { events, sharing } = data;
  const isEvent = choice !== ALL && choice !== NO_EVENT;
  const reason = whyNotShare(sharing);
  return (
    <div className="flex items-end gap-4">
      <div className="mr-auto w-96">
        <Choice
          name="Event"
          value={choice}
          options={{ [ALL]: "All photos", ...eventOptions(events) }}
          onChange={onChoose}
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
            onShare={onShare}
            onTurnOff={onTurnOff}
          />
        )}
      </div>
    </div>
  );
}
