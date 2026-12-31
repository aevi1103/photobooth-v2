"use client";

import { StoreProvider } from "@/components/store-provider";
import { createEventStore, EventStoreContext } from "../stores/event-store";
import type { BoothEvent } from "../types/event";
import { EventList } from "./event-list";

export function EventPanel({ onCurrent }: { onCurrent: (event: BoothEvent) => void }) {
  return (
    <StoreProvider context={EventStoreContext} create={() => createEventStore(onCurrent)}>
      <EventList />
    </StoreProvider>
  );
}
