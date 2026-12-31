import { createContext } from "react";
import { createStore, type StoreApi } from "zustand";
import type { Photo } from "@/features/gallery/types/photo";
import { useScopedStore } from "@/hooks/use-scoped-store";
import { repeat } from "@/lib/repeat";
import { markSignedOut } from "@/stores/session-store";
import type { StaffPageName } from "../constants/pages";
import { readCompact, rememberCompact } from "../lib/compact";
import { type Command, loadBooth, SIGNED_OUT, sendCommand } from "../services/staff-api";
import type { Status } from "../types/staff";

const POLL_MS = 3_000;

type DashboardStore = {
  page: StaffPageName;
  compact: boolean;
  status: Status | null;
  photos: Photo[];
  unreachable: boolean;
  working: boolean;
  openPage: (page: StaffPageName) => void;
  changeCompact: (compact: boolean) => void;
  refresh: () => Promise<void>;
  watch: () => () => void;
  command: (name: Command) => Promise<void>;
};

export const createDashboardStore = () =>
  createStore<DashboardStore>()((set, get) => ({
    page: "Photos",
    compact: readCompact(),
    status: null,
    photos: [],
    unreachable: false,
    working: false,
    openPage: (page) => set({ page }),
    changeCompact: (compact) => {
      set({ compact });
      rememberCompact(compact);
    },
    refresh: async () => {
      const booth = await loadBooth();
      if (booth === SIGNED_OUT) markSignedOut();
      else set(booth ? { ...booth, unreachable: false } : { unreachable: true });
    },
    watch: () => repeat(get().refresh, POLL_MS),
    command: async (name) => {
      set({ working: true });
      await sendCommand(name);
      await get().refresh();
      set({ working: false });
    },
  }));

export const DashboardStoreContext = createContext<StoreApi<DashboardStore> | null>(null);

export const useDashboardStore = <Part>(select: (state: DashboardStore) => Part) =>
  useScopedStore(DashboardStoreContext, select);
