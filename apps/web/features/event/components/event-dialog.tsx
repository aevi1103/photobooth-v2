"use client";

import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { today } from "../lib/event-date";
import type { EventDetails, ListedEvent } from "../types/event";
import { EventDelete } from "./event-delete";
import { EventFields } from "./event-fields";
import { EventImageField } from "./event-image-field";

type Props = {
  event: ListedEvent | null;
  saving: boolean;
  error: string;
  onSave: (details: EventDetails) => void;
  onDelete: () => void;
  onCancel: () => void;
  onSignedOut: () => void;
};

const newEvent = (): EventDetails => ({ title: "", date: today(), details: "", image: null });

export function EventDialog(props: Props) {
  const { event, saving, error, onSave, onDelete, onCancel, onSignedOut } = props;
  const [draft, setDraft] = useState<EventDetails>(event ?? newEvent());
  const { title, date, details, image } = draft;
  const edit = (part: Partial<EventDetails>) => setDraft((current) => ({ ...current, ...part }));

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] grid-cols-2 items-start overflow-y-auto select-none sm:max-w-5xl"
      >
        <DialogTitle className="col-span-2 text-2xl">
          {event ? "Edit event" : "Add event"}
        </DialogTitle>
        <EventFields draft={draft} onChange={edit} />
        <EventImageField
          image={image}
          onChange={(next) => edit({ image: next })}
          onSignedOut={onSignedOut}
        />
        <div className="col-span-2 grid gap-3">
          {error && <ErrorAlert>{error}</ErrorAlert>}
          <div className="flex items-center gap-3">
            {event && <EventDelete event={event} disabled={saving} onDelete={onDelete} />}
            <Button
              variant="outline"
              className="ml-auto h-16 px-10 text-xl"
              disabled={saving}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              className="h-16 px-10 text-xl"
              disabled={saving || !title.trim() || !date}
              onClick={() => onSave({ title, date, details, image })}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
