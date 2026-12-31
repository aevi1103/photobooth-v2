import { createContext } from "react";
import { createStore, type StoreApi } from "zustand";
import type { BoothEvent } from "@/features/event/types/event";
import { useScopedStore } from "@/hooks/use-scoped-store";
import { repeat } from "@/lib/repeat";
import { markSignedOut } from "@/stores/session-store";
import { loadSettings, SIGNED_OUT, saveSettings } from "../services/staff-api";
import type { BoothSettings, Choices } from "../types/staff";

const RETRY_MS = 3_000;

type SettingsStore = {
  saved: BoothSettings | null;
  draft: BoothSettings | null;
  choices: Choices | null;
  error: string;
  saving: boolean;
  loadOnce: () => () => void;
  save: () => Promise<boolean>;
  undo: () => void;
  edit: (part: Partial<BoothSettings>) => void;
  showEvent: (event: BoothEvent) => void;
};

export const createSettingsStore = () =>
  createStore<SettingsStore>()((set, get) => ({
    saved: null,
    draft: null,
    choices: null,
    error: "",
    saving: false,
    loadOnce: () => {
      const stop = repeat(async () => {
        const loaded = await loadSettings();
        if (!loaded) return;
        stop();
        set(({ saved, draft }) => ({
          saved: saved ?? loaded.settings,
          draft: draft ?? loaded.settings,
          choices: loaded.choices,
        }));
      }, RETRY_MS);
      return stop;
    },
    save: async () => {
      const sent = get().draft;
      if (!sent) return false;
      set({ saving: true });
      const result = await saveSettings(sent);
      set({ saving: false });
      if (result === SIGNED_OUT) {
        markSignedOut();
        return false;
      }
      if ("error" in result) {
        set({ error: result.error });
        return false;
      }
      set(({ draft }) => ({
        error: "",
        saved: result.settings,
        draft: draft === sent ? result.settings : draft,
      }));
      return true;
    },
    undo: () => set(({ saved }) => ({ draft: saved, error: "" })),
    edit: (part) => set(({ draft }) => ({ draft: draft && { ...draft, ...part } })),
    showEvent: ({ id, title, details, image }) =>
      set(({ saved, draft }) => {
        const event = { id, title, details, image };
        return { saved: saved && { ...saved, event }, draft: draft && { ...draft, event } };
      }),
  }));

export const isUnsaved = ({ saved, draft }: SettingsStore) =>
  JSON.stringify(draft) !== JSON.stringify(saved);

export const isNameless = ({ draft }: SettingsStore) =>
  Boolean(draft?.filters.some((filter) => !filter.name.trim()));

export const SettingsStoreContext = createContext<StoreApi<SettingsStore> | null>(null);

export const useSettingsStore = <Part>(select: (state: SettingsStore) => Part) =>
  useScopedStore(SettingsStoreContext, select);
