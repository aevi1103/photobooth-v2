import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "../lib/event-date";
import { useEventStore } from "../stores/event-store";
import type { ListedEvent } from "../types/event";

export function EventTable({ events }: { events: ListedEvent[] }) {
  if (!events.length) {
    return (
      <p className="grid h-48 place-items-center text-xl text-muted-foreground">No events yet</p>
    );
  }
  return (
    <div
      data-scrolls
      className="min-h-0 rounded-md border *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-y-auto"
    >
      <Table className="text-xl">
        <TableHeader className="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Photos</TableHead>
            <TableHead aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function EventRow({ event }: { event: ListedEvent }) {
  const working = useEventStore((state) => state.working);
  const makeCurrent = useEventStore((state) => state.makeCurrent);
  const stopCurrent = useEventStore((state) => state.stopCurrent);
  const open = useEventStore((state) => state.open);
  return (
    <TableRow>
      <TableCell className="w-full max-w-0 truncate py-2 font-medium">{event.title}</TableCell>
      <TableCell className="py-2 text-muted-foreground">{formatDate(event.date)}</TableCell>
      <TableCell className="py-2 text-muted-foreground">{event.photos}</TableCell>
      <TableCell className="py-2">
        <div className="flex items-center justify-end gap-3">
          {event.current ? (
            <>
              <Badge className="h-10 px-4 text-lg">Current</Badge>
              <Button
                variant="outline"
                className="h-16 px-6 text-xl"
                disabled={working}
                onClick={() => stopCurrent(event.id)}
              >
                Stop using
              </Button>
            </>
          ) : (
            <Button
              className="h-16 px-6 text-xl"
              disabled={working}
              onClick={() => makeCurrent(event.id)}
            >
              Use this event
            </Button>
          )}
          <Button
            variant="outline"
            className="h-16 px-6 text-xl"
            aria-label={`Edit ${event.title}`}
            onClick={() => open(event)}
          >
            Edit
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
