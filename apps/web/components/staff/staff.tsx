"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Dashboard } from "@/components/staff/dashboard";
import { PinPad } from "@/components/staff/pin-pad";
import { useIdle } from "@/lib/use-idle";

export function Staff() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const leave = useCallback(() => router.replace("/"), [router]);
  const signOut = useCallback(() => setSignedIn(false), []);
  useIdle(true, 60_000, leave);

  return signedIn ? (
    <Dashboard onSignedOut={signOut} onLeave={leave} />
  ) : (
    <PinPad onSignedIn={() => setSignedIn(true)} onLeave={leave} />
  );
}
