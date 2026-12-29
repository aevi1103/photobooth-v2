"use client";

import { cn } from "cn";
import { useId, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { parseColor } from "@/lib/theme";

type Props = {
  /** #rrggbb, or "default" */
  value: string;
  /** What "default" looks like. Without it there is no such choice. */
  fallback?: string;
  quick: Record<string, string>;
  chosen: string;
  onChange: (color: string) => void;
};

/** Any color: by hand, from a few good ones, or typed. */
export function ColorField({ value, fallback, quick, chosen, onChange }: Props) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null); // null while nobody is typing
  const error = typed !== null && !parseColor(typed);
  const color = value === "default" && fallback ? fallback : value;
  return (
    <div role="group" aria-label="Color" className="grid grid-cols-2 gap-3">
      {/* The side room keeps the round handle whole at the edges. */}
      <div className="px-3">
        {/* The package's own styles are not in a layer, so these need "!". */}
        <HexColorPicker
          color={color}
          onChange={onChange}
          className="h-70! w-full! gap-3 [&_.react-colorful\_\_hue]:h-12! [&_.react-colorful\_\_hue]:rounded-lg! [&_.react-colorful\_\_pointer]:size-8! [&_.react-colorful\_\_saturation]:rounded-lg! [&_.react-colorful\_\_saturation]:border-b-0!"
        />
      </div>
      <div className="grid content-between">
        <ToggleGroup
          aria-label="Quick colors"
          value={[value]}
          onValueChange={([next]) => next && onChange(next)}
          className="grid w-full grid-cols-4"
        >
          {fallback && (
            <ToggleGroupItem
              value="default"
              variant="outline"
              className={cn("col-span-4 h-16 text-xl", chosen)}
            >
              Default
            </ToggleGroupItem>
          )}
          {Object.entries(quick).map(([name, option]) => (
            <ToggleGroupItem
              key={option}
              value={option}
              variant="outline"
              aria-label={name}
              className={cn("h-16 px-0", chosen)}
            >
              <span
                aria-hidden
                className="size-9 rounded-full border"
                style={{ background: option }}
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative">
          <Input
            aria-label="Color code"
            aria-invalid={error}
            aria-describedby={error ? `${id}-error` : undefined}
            autoComplete="off"
            spellCheck={false}
            className="h-14 pr-4 pl-14 text-xl md:text-xl"
            value={typed ?? color}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setTyped(event.target.value);
              const next = parseColor(event.target.value);
              if (next) onChange(next);
            }}
            onKeyDown={(event) => event.key === "Enter" && !error && event.currentTarget.blur()}
            onBlur={() => setTyped(null)} // a code that is not valid was never used, so the last good one shows again
          />
          <span
            aria-hidden
            className="absolute top-3 left-3 size-8 rounded-full border"
            style={{ background: color }}
          />
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="col-span-2 text-base text-destructive">
          Use 6 digits, like #c70036.
        </p>
      )}
    </div>
  );
}
