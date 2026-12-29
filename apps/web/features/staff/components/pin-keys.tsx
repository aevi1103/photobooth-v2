import { Delete } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  const digitKey = (digit: string) => (
    <Button
      key={digit}
      variant="secondary"
      className={KEY}
      disabled={disabled}
      onClick={() => onDigit(digit)}
    >
      {digit}
    </Button>
  );

  return (
    <div className="grid grid-cols-3 gap-3">
      {DIGITS.map(digitKey)}
      <Button
        variant="outline"
        className={KEY}
        disabled={disabled}
        aria-label="Delete"
        onClick={onDelete}
      >
        <Delete aria-hidden className="size-8" />
      </Button>
      {digitKey("0")}
      <Button className={`${KEY} text-2xl`} disabled={disabled || !canEnter} onClick={onEnter}>
        Enter
      </Button>
    </div>
  );
}
