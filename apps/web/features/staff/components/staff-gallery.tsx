"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IdleTimer } from "@/components/idle-timer";
import { GalleryScreen } from "@/features/gallery/components/gallery-screen";
import { PinPad } from "./pin-pad";

const IDLE_MS = 180_000;

export function StaffGallery() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(true);
  const leave = () => router.replace("/");

  return (
    <>
      <IdleTimer ms={IDLE_MS} onIdle={leave} />
      {signedIn ? (
        <GalleryScreen onSignedOut={() => setSignedIn(false)} onLeave={leave} />
      ) : (
        <PinPad onSignedIn={() => setSignedIn(true)} onLeave={leave} />
      )}
    </>
  );
}
