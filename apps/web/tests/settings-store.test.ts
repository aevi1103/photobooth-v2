import { expect, test, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@/features/booth/constants/default-settings";
import { createSettingsStore, isUnsaved } from "@/features/staff/stores/settings-store";

test("a change made while the settings are being saved is kept", async () => {
  let finishSaving = () => {};
  vi.stubGlobal("fetch", async (_path: string, init?: RequestInit) => {
    if (init?.method !== "PUT") return Response.json({ settings: DEFAULT_SETTINGS, choices: {} });
    await new Promise<void>((resolve) => {
      finishSaving = resolve;
    });
    return Response.json(JSON.parse(String(init.body)));
  });
  const store = createSettingsStore();
  const { loadOnce, edit, save } = store.getState();
  loadOnce();
  await vi.waitFor(() => expect(store.getState().draft).not.toBeNull());

  edit({ countdown: 5 });
  const saving = save();
  edit({ brightness: 20 });
  finishSaving();
  await saving;

  expect(store.getState().saved).toMatchObject({ countdown: 5, brightness: 0 });
  expect(store.getState().draft).toMatchObject({ countdown: 5, brightness: 20 });
  expect(isUnsaved(store.getState())).toBe(true);
  vi.unstubAllGlobals();
});
