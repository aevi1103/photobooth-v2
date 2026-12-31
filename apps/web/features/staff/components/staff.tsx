"use client";

import { useRouter } from "next/navigation";
import { IdleTimer } from "@/components/idle-timer";
import { StoreProvider } from "@/components/store-provider";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { forgetSession, useSessionStore } from "@/stores/session-store";
import { createDashboardStore, DashboardStoreContext } from "../stores/dashboard-store";
import { createSettingsStore, SettingsStoreContext } from "../stores/settings-store";
import { Dashboard } from "./dashboard";
import { PinPad } from "./pin-pad";

const IDLE_MS = 60_000;

export function Staff() {
  const router = useRouter();
  const signedIn = useSessionStore(({ access }) => access === "signed-in");
  const leave = () => router.replace("/");
  useMountEffect(() => forgetSession);

  return (
    <>
      <IdleTimer ms={IDLE_MS} onIdle={leave} />
      {signedIn ? (
        <StoreProvider context={DashboardStoreContext} create={createDashboardStore}>
          <StoreProvider context={SettingsStoreContext} create={createSettingsStore}>
            <Dashboard onLeave={leave} />
          </StoreProvider>
        </StoreProvider>
      ) : (
        <PinPad onLeave={leave} />
      )}
    </>
  );
}
