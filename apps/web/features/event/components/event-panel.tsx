"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { useEvents } from "../hooks/use-events";
import type { BoothEvent, ListedEvent } from "../types/event";
import { EventDialog } from "./event-dialog";
import { EventTable } from "./event-table";

type Props = { onCurrent: (event: BoothEvent) => void; onSignedOut: () => void };

export function EventPanel({ onCurrent, onSignedOut }: Props) {
  const { events, error, working, clearError, save, use, stop, remove } = useEvents({
    onCurrent,
    onSignedOut,
  });
  const [editing, setEditing] = useState<ListedEvent | "new" | null>(null);
  const editedEvent = editing === "new" ? null : editing;
  const open = (event: ListedEvent | "new") => {
    clearError();
    setEditing(event);
  };
  const closeWhenDone = async (change: Promise<boolean>) => {
    if (await change) setEditing(null);
  };

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3">
      <div className="flex items-center justify-between gap-6">
        <p className="text-lg text-muted-foreground">
          Guests see the current event on the start screen, and new photos belong to it.
        </p>
        <Button variant="secondary" className="h-16 px-6 text-xl" onClick={() => open("new")}>
          <Plus aria-hidden />
          Add event
        </Button>
      </div>
      <div className="grid min-h-0 content-start gap-3">
        {error && !editing && <ErrorAlert>{error}</ErrorAlert>}
        {events && (
          <EventTable events={events} working={working} onUse={use} onStop={stop} onEdit={open} />
        )}
      </div>
      {editing && (
        <EventDialog
          event={editedEvent}
          saving={working}
          error={error}
          onSave={(details) => closeWhenDone(save(editedEvent?.id ?? null, details))}
          onDelete={() => editedEvent && closeWhenDone(remove(editedEvent.id))}
          onCancel={() => setEditing(null)}
          onSignedOut={onSignedOut}
        />
      )}
    </div>
  );
}
