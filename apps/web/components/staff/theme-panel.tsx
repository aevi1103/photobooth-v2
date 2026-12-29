"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { COLORS, MODES, type Theme, themeClasses } from "@/lib/theme";
import { cn } from "cn";

const chosen = "aria-pressed:border-foreground aria-pressed:ring-2 aria-pressed:ring-foreground";

export function ThemePanel({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  return (
    <div className="grid gap-6 p-1">
      <ToggleGroup
        aria-label="Mode"
        value={[theme.mode]}
        onValueChange={([mode]) => mode && onChange({ ...theme, mode: mode as Theme["mode"] })}
        className="grid w-full grid-cols-2"
      >
        {Object.entries(MODES).map(([mode, name]) => (
          <ToggleGroupItem key={mode} value={mode} variant="outline" className={cn("h-16 text-xl", chosen)}>
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        aria-label="Color"
        value={[theme.color]}
        onValueChange={([color]) => color && onChange({ ...theme, color: color as Theme["color"] })}
        className="grid w-full grid-cols-3 gap-3"
      >
        {Object.entries(COLORS).map(([color, name]) => (
          // Each one wears its own theme.
          <ToggleGroupItem
            key={color}
            value={color}
            variant="outline"
            className={cn(
              themeClasses({ color: color as Theme["color"], mode: theme.mode }),
              "h-24 justify-start gap-4 rounded-2xl bg-background px-5 text-xl text-foreground",
              chosen,
            )}
          >
            <span aria-hidden className="size-12 rounded-full border bg-primary" />
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-base text-muted-foreground">
        You see the theme here at once. Guests get it after Save.
      </p>
    </div>
  );
}
