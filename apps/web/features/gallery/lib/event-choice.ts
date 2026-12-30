import { formatDate } from "@/features/event/lib/event-date";
import type { ListedEvent } from "@/features/event/types/event";
import type { Photo } from "../types/photo";

export const ALL = "all";
export const NO_EVENT = "none";

const eventLabel = ({ title, date, current }: ListedEvent) =>
  `${title} · ${formatDate(date)}${current ? " (current)" : ""}`;

/** For a list to choose from: each event, then photos without one. */
export const eventOptions = (events: ListedEvent[]): Record<string, string> => ({
  ...Object.fromEntries(events.map((event) => [event.id, eventLabel(event)])),
  [NO_EVENT]: "No event",
});

export const currentEvent = (events: ListedEvent[]) => events.find((event) => event.current);

export const photosOf = (photos: Photo[], choice: string) =>
  choice === ALL ? photos : photos.filter((photo) => (photo.event_id ?? NO_EVENT) === choice);

/** The event that all these photos belong to, or else the current one. */
export function likelyEvent(photos: Photo[], events: ListedEvent[]) {
  const ids = new Set(photos.map((photo) => photo.event_id ?? NO_EVENT));
  const [only] = ids;
  return ids.size === 1 && only !== NO_EVENT ? only : (currentEvent(events)?.id ?? NO_EVENT);
}
