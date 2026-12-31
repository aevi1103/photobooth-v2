"use client";

import { StoreProvider } from "@/components/store-provider";
import { BoothStoreContext, createBoothStore } from "../stores/booth-store";
import type { GuestSettings } from "../types/guest-settings";
import { BoothStage } from "./booth-stage";

export function Booth({ initialSettings }: { initialSettings: GuestSettings }) {
  return (
    <StoreProvider context={BoothStoreContext} create={() => createBoothStore(initialSettings)}>
      <BoothStage />
    </StoreProvider>
  );
}
