"use client";

import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { today } from "../lib/event-date";
import { useEventStore } from "../stores/event-store";
import type { EventDetails, ListedEvent } from "../types/event";
import { EventDelete } from "./event-delete";
import { EventFields } from "./event-fields";
import { EventImageField } from "./event-image-field";

const newEvent = (): EventDetails => ({ title: "", date: today(), details: "", image: null });

export function EventDialog({ event }: { event: ListedEvent | null }) {
  const saving = useEventStore((state) => state.working);
  const error = useEventStore((state) => state.error);
  const save = useEventStore((state) => state.save);
  const remove = useEventStore((state) => state.remove);
  const close = useEventStore((state) => state.close);
  const [draft, setDraft] = useState<EventDetails>(event ?? newEvent());
  const { title, date, details, image } = draft;
  const edit = (part: Partial<EventDetails>) => setDraft((current) => ({ ...current, ...part }));

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !saving && close()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] grid-cols-2 items-start overflow-y-auto select-none sm:max-w-5xl"
      >
        <DialogTitle className="col-span-2 text-2xl">
          {event ? "Edit event" : "Add event"}
        </DialogTitle>
        <EventFields draft={draft} onChange={edit} />
        <EventImageField image={image} onChange={(next) => edit({ image: next })} />
        <div className="col-span-2 grid gap-3">
          {error && <ErrorAlert>{error}</ErrorAlert>}
          <div className="flex items-center gap-3">
            {event && (
              <EventDelete event={event} disabled={saving} onDelete={() => remove(event.id)} />
            )}
            <Button
              variant="outline"
              className="ml-auto h-16 px-10 text-xl"
              disabled={saving}
              onClick={close}
            >
              Cancel
            </Button>
            <Button
              className="h-16 px-10 text-xl"
              disabled={saving || !title.trim() || !date}
              onClick={() => save(event?.id ?? null, { title, date, details, image })}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
