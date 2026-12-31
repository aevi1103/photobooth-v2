"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { markSignedIn } from "@/stores/session-store";
import { type PinRefused, signIn } from "../services/staff-api";
import { ChangePin } from "./change-pin";
import { PinEntry } from "./pin-entry";

export function PinPad({ onLeave }: { onLeave: () => void }) {
  const shown = useRef(false);
  const [defaultPin, setDefaultPin] = useState<string | null>(null);
  const [refused, setRefused] = useState<PinRefused | null>(null);
  const [checking, setChecking] = useState(false);
  useMountEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  });

  const signInIfStillHere = () => {
    if (shown.current) markSignedIn();
  };

  async function enter(pin: string) {
    setChecking(true);
    setRefused(null);
    const result = await signIn(pin);
    setChecking(false);
    if (!result.ok) setRefused(result);
    else if (result.mustChange) setDefaultPin(pin);
    else signInIfStillHere();
  }

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 select-none">
      <h1 className="font-heading text-4xl font-bold">
        {defaultPin ? "Choose a new staff PIN" : "Staff PIN"}
      </h1>
      {defaultPin ? (
        <>
          <p className="text-lg text-muted-foreground">
            The booth still uses the PIN from its setup. Change it to open the staff screen.
          </p>
          <ChangePin current={defaultPin} onChanged={signInIfStillHere} />
        </>
      ) : (
        <PinEntry
          checking={checking}
          refused={refused}
          onUnlocked={() => setRefused(null)}
          onEnter={enter}
        />
      )}
      <Button variant="outline" size="touch" onClick={onLeave}>
        Back to booth
      </Button>
    </main>
  );
}
