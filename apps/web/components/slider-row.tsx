"use client";

import { useId, useState } from "react";
import { TypedValue } from "@/components/typed-value";
import { Slider } from "@/components/ui/slider";
import { useDoubleTap } from "@/hooks/use-double-tap";
import type { Limits } from "@/lib/slider-value";

type Props = Limits & {
  name: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
};

export function SliderRow({ name, value, step, onChange, ...limits }: Props) {
  const id = useId();
  const [error, setError] = useState("");
  const resetOnDoubleTap = useDoubleTap(() => onChange(0));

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
          min={limits.min}
          max={limits.max}
          step={step}
          value={[value]}
          onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
          onPointerUp={resetOnDoubleTap}
          className="[&_[data-slot=slider-control]]:h-12 [&_[data-slot=slider-thumb]]:size-8"
        />
      )}
      <TypedValue
        {...limits}
        name={name}
        value={value}
        error={error}
        errorId={`${id}-error`}
        onError={setError}
        onChange={onChange}
      />
    </div>
  );
}
