import { staffRequest } from "@/lib/staff-request";
import type { EventDetails, ListedEvent } from "../types/event";

export const loadEvents = () => staffRequest<ListedEvent[]>("events");

export const saveEvent = (id: string | null, details: EventDetails) =>
  id
    ? staffRequest<ListedEvent>(`events/${id}`, "PUT", details)
    : staffRequest<ListedEvent>("events", "POST", details);

export const makeCurrent = (id: string) => staffRequest<ListedEvent>(`events/${id}/current`, "PUT");

export const stopCurrent = (id: string) =>
  staffRequest<ListedEvent>(`events/${id}/current`, "DELETE");

export const deleteEvent = (id: string) => staffRequest<null>(`events/${id}`, "DELETE");
