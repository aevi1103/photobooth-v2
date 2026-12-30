import { useState } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { isRefused, type Refused } from "@/lib/staff-request";
import {
  deleteEvent,
  loadEvents,
  makeCurrent,
  saveEvent,
  stopCurrent,
} from "../services/events-api";
import type { BoothEvent, EventDetails, ListedEvent } from "../types/event";

const NO_EVENT: BoothEvent = { id: null, title: "", details: "", image: null };

type Listeners = { onSignedOut: () => void; onCurrent: (event: BoothEvent) => void };

export function useEvents({ onSignedOut, onCurrent }: Listeners) {
  const [events, setEvents] = useState<ListedEvent[] | null>(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const explain = (refused: Refused) =>
    refused === "signed-out" ? onSignedOut() : setError(refused.refusal);

  async function refresh() {
    const loaded = await loadEvents();
    if (isRefused(loaded)) explain(loaded);
    else setEvents(loaded);
  }

  async function change(action: () => Promise<ListedEvent | Refused | null>) {
    setWorking(true);
    setError("");
    const result = await action();
    const done = !isRefused(result);
    if (done) {
      if (result?.current) onCurrent(result);
      await refresh();
    } else explain(result);
    setWorking(false);
    return done;
  }

  useMountEffect(() => {
    refresh();
  });

  return {
    events,
    error,
    working,
    clearError: () => setError(""),
    save: (id: string | null, details: EventDetails) => change(() => saveEvent(id, details)),
    use: (id: string) => change(() => makeCurrent(id)),
    stop: async (id: string) => {
      if (await change(() => stopCurrent(id))) onCurrent(NO_EVENT);
    },
    remove: (id: string) => change(() => deleteEvent(id)),
  };
}
