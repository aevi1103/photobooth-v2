"use client";

import { useRouter } from "next/navigation";
import { IdleTimer } from "@/components/idle-timer";
import { StoreProvider } from "@/components/store-provider";
import { GalleryScreen } from "@/features/gallery/components/gallery-screen";
import { createGalleryStore, GalleryStoreContext } from "@/features/gallery/stores/gallery-store";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { forgetSession, useSessionStore } from "@/stores/session-store";
import { PinPad } from "./pin-pad";

const IDLE_MS = 180_000;

export function StaffGallery() {
  const router = useRouter();
  const signedOut = useSessionStore(({ access }) => access === "signed-out");
  const leave = () => router.replace("/");
  useMountEffect(() => forgetSession);

  return (
    <>
      <IdleTimer ms={IDLE_MS} onIdle={leave} />
      {signedOut ? (
        <PinPad onLeave={leave} />
      ) : (
        <StoreProvider context={GalleryStoreContext} create={createGalleryStore}>
          <GalleryScreen onLeave={leave} />
        </StoreProvider>
      )}
    </>
  );
}
