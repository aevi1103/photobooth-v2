"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { type Limits, parseValue } from "@/lib/slider-value";

type Props = Limits & {
  name: string;
  value: number;
  error: string;
  errorId: string;
  onError: (error: string) => void;
  onChange: (value: number) => void;
};

const withSign = (value: number, min: number) =>
  min < 0 && value > 0 ? `+${value}` : String(value);

export function TypedValue(props: Props) {
  const { name, value, error, errorId, onError, onChange, ...limits } = props;
  const [typed, setTyped] = useState<string | null>(null);

  function type(text: string) {
    setTyped(text);
    const result = parseValue(text, limits);
    onError("error" in result ? result.error : "");
    if ("value" in result) onChange(result.value);
  }

  function showLastGoodValue() {
    setTyped(null);
    onError("");
  }

  return (
    <Input
      aria-label={`${name} value`}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
      inputMode="decimal"
      autoComplete="off"
      className="h-10 px-1 text-center text-base tabular-nums md:text-base"
      value={typed ?? withSign(value, limits.min)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => type(event.target.value)}
      onKeyDown={(event) => event.key === "Enter" && !error && event.currentTarget.blur()}
      onBlur={showLastGoodValue}
    />
  );
}
