import { createContext } from "react";
import { createStore, type StoreApi } from "zustand";
import { applyTheme } from "@/features/theme/lib/theme";
import { useScopedStore } from "@/hooks/use-scoped-store";
import { type Event, reduce, type State } from "../lib/booth-machine";
import { loadGuestSettings } from "../services/booth-api";
import type { GuestSettings } from "../types/guest-settings";

type BoothStore = {
  screen: State;
  settings: GuestSettings;
  simulated: boolean;
  dispatch: (event: Event) => void;
  showSimulated: (simulated: boolean) => void;
  refreshSettings: () => void;
};

export const createBoothStore = (settings: GuestSettings) =>
  createStore<BoothStore>()((set) => ({
    screen: { name: "start" },
    settings,
    simulated: false,
    dispatch: (event) => set(({ screen }) => ({ screen: reduce(screen, event) })),
    showSimulated: (simulated) => set({ simulated }),
    refreshSettings: () => {
      loadGuestSettings().then(
        (latest) => {
          set({ settings: latest });
          applyTheme(latest.theme);
        },
        (error) => console.error(error),
      );
    },
  }));

export const BoothStoreContext = createContext<StoreApi<BoothStore> | null>(null);

export const useBoothStore = <Part>(select: (state: BoothStore) => Part) =>
  useScopedStore(BoothStoreContext, select);
