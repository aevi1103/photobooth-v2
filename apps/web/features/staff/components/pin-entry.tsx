"use client";

import { useState } from "react";
import type { PinRefused } from "../services/staff-api";
import { LockNotice } from "./lock-notice";
import { PinKeys } from "./pin-keys";

const MAX_DIGITS = 12;

type Props = {
  checking: boolean;
  refused: PinRefused | null;
  onUnlocked: () => void;
  onEnter: (pin: string) => void;
};

export function PinEntry({ checking, refused, onUnlocked, onEnter }: Props) {
  const [pin, setPin] = useState("");
  const lockedSeconds = refused?.lockedSeconds ?? 0;
  return (
    <>
      <p
        role="img"
        aria-label={`${pin.length} digits entered`}
        className="h-10 text-4xl tracking-[0.4em]"
      >
        {"•".repeat(pin.length)}
      </p>
      <p role="alert" className="h-8 text-xl text-destructive">
        {lockedSeconds ? (
          <LockNotice seconds={lockedSeconds} onDone={onUnlocked} />
        ) : (
          refused?.error
        )}
      </p>
      <PinKeys
        disabled={checking || lockedSeconds > 0}
        canEnter={pin.length > 0}
        onDigit={(digit) => setPin((current) => (current + digit).slice(0, MAX_DIGITS))}
        onDelete={() => setPin((current) => current.slice(0, -1))}
        onEnter={() => {
          setPin("");
          onEnter(pin);
        }}
      />
    </>
  );
}
