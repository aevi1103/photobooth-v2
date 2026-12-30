"use client";

import { Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useKeyClicks } from "../hooks/use-key-clicks";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const KEY = "h-20 w-28 text-3xl";

type Props = {
  disabled: boolean;
  canEnter: boolean;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onEnter: () => void;
};

export function PinKeys({ disabled, canEnter, onDigit, onDelete, onEnter }: Props) {
  const keys = useKeyClicks();
  const digitKey = (digit: string) => (
    <Button
      key={digit}
      variant="secondary"
      className={KEY}
      disabled={disabled}
      aria-keyshortcuts={digit}
      onClick={() => onDigit(digit)}
    >
      {digit}
    </Button>
  );

  return (
    <div ref={keys} className="grid grid-cols-3 gap-3">
      {DIGITS.map(digitKey)}
      <Button
        variant="outline"
        className={KEY}
        disabled={disabled}
        aria-label="Delete"
        aria-keyshortcuts="Backspace"
        onClick={onDelete}
      >
        <Delete aria-hidden className="size-8" />
      </Button>
      {digitKey("0")}
      <Button
        className={`${KEY} text-2xl`}
        disabled={disabled || !canEnter}
        aria-keyshortcuts="Enter"
        onClick={onEnter}
      >
        Enter
      </Button>
    </div>
  );
}
