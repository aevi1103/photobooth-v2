import { createContext } from "react";
import { createStore, type StoreApi } from "zustand";
import { useScopedStore } from "@/hooks/use-scoped-store";
import { repeat } from "@/lib/repeat";
import { isRefused, type Refused } from "@/lib/staff-request";
import { markSignedOut } from "@/stores/session-store";
import { ALL, currentEvent } from "../lib/event-choice";
import { type GalleryData, loadGallery } from "../services/gallery-api";

const POLL_MS = 10_000;

export type GalleryDialogName = "share" | "upload" | "move";

type GalleryStore = {
  data: GalleryData | null;
  unreachable: string;
  error: string;
  working: boolean;
  choice: string;
  dialog: GalleryDialogName | null;
  selectedIds: ReadonlySet<string>;
  refresh: () => Promise<void>;
  watch: () => () => void;
  change: <T>(action: () => Promise<T | Refused>) => Promise<{ answer: T } | null>;
  choose: (choice: string) => void;
  openDialog: (dialog: GalleryDialogName) => void;
  closeDialog: () => void;
  select: (ids: string[]) => void;
  toggle: (id: string) => void;
};

export const createGalleryStore = () =>
  createStore<GalleryStore>()((set, get) => ({
    data: null,
    unreachable: "",
    error: "",
    working: false,
    choice: ALL,
    dialog: null,
    selectedIds: new Set(),
    refresh: async () => {
      const loaded = await loadGallery();
      if (loaded === "signed-out") return markSignedOut();
      if (isRefused(loaded)) return set({ unreachable: loaded.refusal });
      set(({ data, choice }) => ({
        data: loaded,
        unreachable: "",
        choice: data ? choice : (currentEvent(loaded.events)?.id ?? ALL),
      }));
    },
    watch: () => repeat(get().refresh, POLL_MS),
    change: async (action) => {
      set({ working: true, error: "" });
      const answer = await action();
      const refused = isRefused(answer);
      if (!refused) await get().refresh();
      else if (answer === "signed-out") markSignedOut();
      else set({ error: answer.refusal });
      set({ working: false });
      return refused ? null : { answer };
    },
    choose: (choice) => set({ choice, selectedIds: new Set() }),
    openDialog: (dialog) => set({ dialog, error: "" }),
    closeDialog: () => set({ dialog: null }),
    select: (ids) => set({ selectedIds: new Set(ids) }),
    toggle: (id) =>
      set(({ selectedIds }) => {
        const next = new Set(selectedIds);
        if (!next.delete(id)) next.add(id);
        return { selectedIds: next };
      }),
  }));

export const GalleryStoreContext = createContext<StoreApi<GalleryStore> | null>(null);

export const useGalleryStore = <Part>(select: (state: GalleryStore) => Part) =>
  useScopedStore(GalleryStoreContext, select);
