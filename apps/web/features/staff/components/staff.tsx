"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IdleTimer } from "@/components/idle-timer";
import { Dashboard } from "./dashboard";
import { PinPad } from "./pin-pad";

const IDLE_MS = 60_000;

export function Staff() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const leave = () => router.replace("/");

  return (
    <>
      <IdleTimer ms={IDLE_MS} onIdle={leave} />
      {signedIn ? (
        <Dashboard onSignedOut={() => setSignedIn(false)} onLeave={leave} />
      ) : (
        <PinPad onSignedIn={() => setSignedIn(true)} onLeave={leave} />
      )}
    </>
  );
}
