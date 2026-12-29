"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { parseColor } from "@/lib/color";

type Props = { color: string; errorId: string; onChange: (color: string) => void };

export function ColorCode({ color, errorId, onChange }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const invalid = typed !== null && !parseColor(typed);

  function type(code: string) {
    setTyped(code);
    const next = parseColor(code);
    if (next) onChange(next);
  }

  return (
    <>
      <div className="relative self-end">
        <Input
          aria-label="Color code"
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          autoComplete="off"
          spellCheck={false}
          className="h-14 pr-4 pl-14 text-xl md:text-xl"
          value={typed ?? color}
          onFocus={(event) => event.target.select()}
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && !invalid && event.currentTarget.blur()}
          onBlur={() => setTyped(null)}
        />
        <span
          aria-hidden
          className="absolute top-3 left-3 size-8 rounded-full border"
          style={{ background: color }}
        />
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="col-span-2 text-base text-destructive">
          Use 6 digits, like #c70036.
        </p>
      )}
    </>
  );
}
