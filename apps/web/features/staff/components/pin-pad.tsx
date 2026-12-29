"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signIn } from "../services/staff-api";
import { LockNotice } from "./lock-notice";
import { PinKeys } from "./pin-keys";

const MAX_DIGITS = 12;

type Props = { onSignedIn: () => void; onLeave: () => void };

export function PinPad({ onSignedIn, onLeave }: Props) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [lockedSeconds, setLockedSeconds] = useState(0);

  async function submit() {
    setChecking(true);
    setError("");
    const result = await signIn(pin);
    if (result.ok) return onSignedIn();
    setLockedSeconds(result.lockedSeconds);
    setError(result.lockedSeconds ? "" : result.error);
    setPin("");
    setChecking(false);
  }

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-5 select-none">
      <h1 className="font-heading text-4xl font-bold">Staff PIN</h1>
      <p
        role="img"
        aria-label={`${pin.length} digits entered`}
        className="h-10 text-4xl tracking-[0.4em]"
      >
        {"•".repeat(pin.length)}
      </p>
      <p role="alert" className="h-8 text-xl text-destructive">
        {lockedSeconds ? (
          <LockNotice seconds={lockedSeconds} onDone={() => setLockedSeconds(0)} />
        ) : (
          error
        )}
      </p>
      <PinKeys
        disabled={checking || lockedSeconds > 0}
        canEnter={pin.length > 0}
        onDigit={(digit) => setPin((current) => (current + digit).slice(0, MAX_DIGITS))}
        onDelete={() => setPin((current) => current.slice(0, -1))}
        onEnter={submit}
      />
      <Button variant="outline" size="touch" onClick={onLeave}>
        Back to booth
      </Button>
    </main>
  );
}
