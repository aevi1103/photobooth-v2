import { createContext } from "react";
import { createStore, type StoreApi } from "zustand";
import { useScopedStore } from "@/hooks/use-scoped-store";
import { isRefused, type Refused } from "@/lib/staff-request";
import { markSignedOut } from "@/stores/session-store";
import {
  deleteEvent,
  loadEvents,
  makeCurrent,
  saveEvent,
  stopCurrent,
} from "../services/events-api";
import type { BoothEvent, EventDetails, ListedEvent } from "../types/event";

const NO_EVENT: BoothEvent = { id: null, title: "", details: "", image: null };

type EventStore = {
  events: ListedEvent[] | null;
  error: string;
  working: boolean;
  editing: ListedEvent | "new" | null;
  load: () => Promise<void>;
  open: (event: ListedEvent | "new") => void;
  close: () => void;
  save: (id: string | null, details: EventDetails) => Promise<void>;
  remove: (id: string) => Promise<void>;
  makeCurrent: (id: string) => Promise<void>;
  stopCurrent: (id: string) => Promise<void>;
};

export const createEventStore = (onCurrent: (event: BoothEvent) => void) =>
  createStore<EventStore>()((set, get) => {
    const explain = (refused: Refused) =>
      refused === "signed-out" ? markSignedOut() : set({ error: refused.refusal });

    async function change(action: () => Promise<ListedEvent | Refused | null>) {
      set({ working: true, error: "" });
      const result = await action();
      const done = !isRefused(result);
      if (done) {
        if (result?.current) onCurrent(result);
        await get().load();
      } else explain(result);
      set({ working: false });
      return done;
    }

    return {
      events: null,
      error: "",
      working: false,
      editing: null,
      load: async () => {
        const loaded = await loadEvents();
        if (isRefused(loaded)) explain(loaded);
        else set({ events: loaded });
      },
      open: (editing) => set({ editing, error: "" }),
      close: () => set({ editing: null }),
      save: async (id, details) => {
        if (await change(() => saveEvent(id, details))) get().close();
      },
      remove: async (id) => {
        if (await change(() => deleteEvent(id))) get().close();
      },
      makeCurrent: async (id) => {
        await change(() => makeCurrent(id));
      },
      stopCurrent: async (id) => {
        if (await change(() => stopCurrent(id))) onCurrent(NO_EVENT);
      },
    };
  });

export const EventStoreContext = createContext<StoreApi<EventStore> | null>(null);

export const useEventStore = <Part>(select: (state: EventStore) => Part) =>
  useScopedStore(EventStoreContext, select);
