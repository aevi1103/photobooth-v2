import { Plus } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { useEventStore } from "../stores/event-store";
import { EventDialog } from "./event-dialog";
import { EventTable } from "./event-table";

export function EventList() {
  const events = useEventStore((state) => state.events);
  const error = useEventStore((state) => state.error);
  const editing = useEventStore((state) => state.editing);
  const load = useEventStore((state) => state.load);
  const open = useEventStore((state) => state.open);
  useMountEffect(() => {
    load();
  });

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
        {events && <EventTable events={events} />}
      </div>
      {editing && <EventDialog event={editing === "new" ? null : editing} />}
    </div>
  );
}
