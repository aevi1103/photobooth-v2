"use client";

import { useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { parseValue } from "@/lib/slider-value";

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 24;

type Props = {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  whole?: boolean;
  onChange: (value: number) => void;
};

/** A slider with a box for typing the value. A double tap sets it back to 0. */
export function SliderRow({ name, value, min, max, step, whole, onChange }: Props) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null); // null while nobody is typing
  const lastTap = useRef({ at: -Infinity, x: 0 });
  const result = typed === null ? null : parseValue(typed, { min, max, whole });
  const error = result && "error" in result ? result.error : "";

  // Not onDoubleClick: a touchscreen does not send it reliably on a slider.
  function tap(event: React.PointerEvent) {
    const { at, x } = lastTap.current;
    const double =
      event.timeStamp - at < DOUBLE_TAP_MS && Math.abs(event.clientX - x) < DOUBLE_TAP_PX;
    lastTap.current = double ? { at: -Infinity, x: 0 } : { at: event.timeStamp, x: event.clientX };
    if (double) setTimeout(() => onChange(0)); // after the slider has handled this tap itself
  }

  return (
    <div className="grid h-12 grid-cols-[8.5rem_1fr_4.5rem] items-center gap-3">
      <span id={id} className="text-base leading-tight">
        {name}
      </span>
      {error ? (
        <span id={`${id}-error`} role="alert" className="text-base text-destructive">
          {error}
        </span>
      ) : (
        <Slider
          aria-labelledby={id}
          min={min}
          max={max}
          step={step}
          value={[value]}
          onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
          onPointerUp={tap}
          className="[&_[data-slot=slider-control]]:h-12 [&_[data-slot=slider-thumb]]:size-8"
        />
      )}
      <Input
        aria-label={`${name} value`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        inputMode="decimal"
        autoComplete="off"
        className="h-10 px-1 text-center text-base tabular-nums md:text-base"
        value={typed ?? (min < 0 && value > 0 ? `+${value}` : String(value))}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setTyped(event.target.value);
          const next = parseValue(event.target.value, { min, max, whole });
          if ("value" in next) onChange(next.value);
        }}
        onKeyDown={(event) => event.key === "Enter" && !error && event.currentTarget.blur()}
        onBlur={() => setTyped(null)} // a value that is not valid was never used, so the last good one shows again
      />
    </div>
  );
}
