"use client";

import { useState } from "react";
import { isValidNewPin } from "@/lib/settings";
import { changePin, type PinRefused } from "../services/staff-api";
import { PinEntry } from "./pin-entry";

type Given = { current?: string; next?: string };

const refusal = (error: string): PinRefused => ({ ok: false, error, lockedSeconds: 0 });

const stepName = ({ current, next }: Given) => {
  if (current === undefined) return "Enter the current PIN";
  return next === undefined ? "Enter a new PIN, 4 to 12 digits" : "Enter the new PIN again";
};

export function ChangePin({ current, onChanged }: { current?: string; onChanged: () => void }) {
  const [given, setGiven] = useState<Given>({ current });
  const [refused, setRefused] = useState<PinRefused | null>(null);
  const [checking, setChecking] = useState(false);

  const startOver = (why: PinRefused) => {
    setGiven({ current });
    setRefused(why);
  };

  async function enter(pin: string) {
    setRefused(null);
    if (given.current === undefined) return setGiven({ current: pin });
    if (given.next === undefined) {
      if (!isValidNewPin(pin)) return setRefused(refusal("Use 4 to 12 digits."));
      return setGiven({ ...given, next: pin });
    }
    if (pin !== given.next) return startOver(refusal("The two PINs are different. Start again."));
    setChecking(true);
    const result = await changePin(given.current, pin);
    setChecking(false);
    if (result.ok) onChanged();
    else startOver(result);
  }

  return (
    <>
      <p role="status" className="text-xl">
        {stepName(given)}
      </p>
      <PinEntry
        checking={checking}
        refused={refused}
        onUnlocked={() => setRefused(null)}
        onEnter={enter}
      />
    </>
  );
}
