"use client";

import { Delete } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const MAX_DIGITS = 12;

export function PinPad({ onSignedIn, onLeave }: { onSignedIn: () => void; onLeave: () => void }) {
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);
  const [wait, setWait] = useState(0);
  const blocked = checking || wait > 0;

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1_000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function submit() {
    setChecking(true);
    setMessage("");
    try {
      const response = await fetch("/api/staff/login", {
        method: "POST",
        body: JSON.stringify({ pin }),
      });
      if (response.ok) return onSignedIn();
      const { retryAfter } = await response.json();
      if (retryAfter) setWait(retryAfter);
      else setMessage("Wrong PIN");
    } catch {
      setMessage("The booth is not answering. Try again.");
    } finally {
      setPin("");
      setChecking(false);
    }
  }

  const key = "h-20 w-28 text-3xl";
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-5 select-none">
      <h1 className="font-heading text-4xl font-bold">Staff PIN</h1>
      <p aria-label={`${pin.length} digits entered`} className="h-10 text-4xl tracking-[0.4em]">
        {"•".repeat(pin.length)}
      </p>
      <p role="alert" className="h-8 text-xl text-destructive">
        {wait ? `Too many tries. Wait ${wait} seconds.` : message}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <Button
            key={digit}
            variant="secondary"
            className={key}
            disabled={blocked}
            onClick={() => setPin((current) => (current + digit).slice(0, MAX_DIGITS))}
          >
            {digit}
          </Button>
        ))}
        <Button
          variant="outline"
          className={key}
          disabled={blocked}
          aria-label="Delete"
          onClick={() => setPin((current) => current.slice(0, -1))}
        >
          <Delete aria-hidden className="size-8" />
        </Button>
        <Button
          variant="secondary"
          className={key}
          disabled={blocked}
          onClick={() => setPin((current) => `${current}0`.slice(0, MAX_DIGITS))}
        >
          0
        </Button>
        <Button className={`${key} text-2xl`} disabled={blocked || !pin} onClick={submit}>
          Enter
        </Button>
      </div>
      <Button variant="outline" size="touch" onClick={onLeave}>
        Back to booth
      </Button>
    </main>
  );
}
