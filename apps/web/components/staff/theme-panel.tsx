"use client";

import { Choice, names } from "@/components/staff/choice";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { BoothEvent } from "@/lib/booth-settings";
import { BODY_FONTS, COLORS, fontFamily, FONTS, MODES, RADII, TEXT_SIZES, type Theme, themeClasses } from "@/lib/theme";
import { cn } from "cn";

const RADIUS_NAMES = names(RADII);
const SIZE_NAMES = names(TEXT_SIZES);
const chosen = "aria-pressed:border-foreground aria-pressed:ring-2 aria-pressed:ring-foreground";

type Props = { theme: Theme; event: BoothEvent; onChange: (theme: Theme) => void };

export function ThemePanel({ theme, event, onChange }: Props) {
  const change = (part: Partial<Theme>) => onChange({ ...theme, ...part });
  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-4">
        <ToggleGroup
          aria-label="Mode"
          value={[theme.mode]}
          onValueChange={([mode]) => mode && change({ mode: mode as Theme["mode"] })}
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
          onValueChange={([color]) => color && change({ color: color as Theme["color"] })}
          className="grid w-full grid-cols-3"
        >
          {Object.entries(COLORS).map(([color, name]) => (
            // Each one wears its own theme.
            <ToggleGroupItem
              key={color}
              value={color}
              variant="outline"
              className={cn(
                themeClasses({ color: color as Theme["color"], mode: theme.mode }),
                "h-16 justify-start gap-3 bg-background px-4 text-lg text-foreground",
                chosen,
              )}
            >
              <span aria-hidden className="size-8 rounded-full border bg-primary" />
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <Choice
            name="Heading font"
            value={theme.heading_font}
            options={FONTS}
            font={fontFamily}
            onChange={(heading_font) => change({ heading_font })}
          />
          <Choice
            name="Text font"
            value={theme.body_font}
            options={BODY_FONTS}
            font={(font) => fontFamily(font)}
            onChange={(body_font) => change({ body_font })}
          />
          <Choice name="Corners" value={theme.radius} options={RADIUS_NAMES} onChange={(radius) => change({ radius })} />
          <Choice
            name="Guest text size"
            value={theme.text_size}
            options={SIZE_NAMES}
            onChange={(text_size) => change({ text_size })}
          />
        </div>
      </div>
      <div className="grid gap-3">
        <div
          role="group"
          aria-label="Sample"
          className="guest grid min-h-96 content-center justify-items-center gap-6 overflow-hidden rounded-lg border p-6 text-center"
        >
          <p className="line-clamp-2 pt-[0.25em] font-heading text-5xl font-bold text-balance break-words">{event.title || "Ana & Ben"}</p>
          <p className="line-clamp-3 text-2xl whitespace-pre-line break-words">{event.details || "Welcome to our party"}</p>
          <div className="flex flex-wrap justify-center gap-3" inert>
            <Button size="touch">Done</Button>
            <Button size="touch" variant="secondary">
              Retake
            </Button>
          </div>
        </div>
        <p className="text-base text-muted-foreground">
          You see the theme here at once. Guests get it after Save. Fonts and text size change only what guests see.
        </p>
      </div>
    </div>
  );
}
