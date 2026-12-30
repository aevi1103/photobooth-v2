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
import type { ListedEvent } from "../types/event";

type Props = {
  events: ListedEvent[];
  working: boolean;
  onUse: (id: string) => void;
  onStop: (id: string) => void;
  onEdit: (event: ListedEvent) => void;
};

export function EventTable({ events, working, onUse, onStop, onEdit }: Props) {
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
            <EventRow
              key={event.id}
              event={event}
              working={working}
              onUse={() => onUse(event.id)}
              onStop={() => onStop(event.id)}
              onEdit={() => onEdit(event)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

type RowProps = {
  event: ListedEvent;
  working: boolean;
  onUse: () => void;
  onStop: () => void;
  onEdit: () => void;
};

function EventRow({ event, working, onUse, onStop, onEdit }: RowProps) {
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
                onClick={onStop}
              >
                Stop using
              </Button>
            </>
          ) : (
            <Button className="h-16 px-6 text-xl" disabled={working} onClick={onUse}>
              Use this event
            </Button>
          )}
          <Button
            variant="outline"
            className="h-16 px-6 text-xl"
            aria-label={`Edit ${event.title}`}
            onClick={onEdit}
          >
            Edit
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
