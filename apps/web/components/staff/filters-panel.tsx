"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { LookPreview } from "@/components/staff/look-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FILTERS } from "@/lib/filters";
import { type CustomFilter, newFilter, toLook, withBrightness } from "@/lib/look";
import type { BoothSettings } from "@/lib/booth-settings";

const MAX_FILTERS = 8;
const SLIDERS = [
  { key: "red", name: "WB Red", min: -9, max: 9, step: 1 },
  { key: "green", name: "WB Green", min: -9, max: 9, step: 1 },
  { key: "blue", name: "WB Blue", min: -9, max: 9, step: 1 },
  { key: "warmth", name: "Warmth", min: -100, max: 100, step: 5 },
  { key: "brightness", name: "Brightness", min: -100, max: 100, step: 5 },
  { key: "contrast", name: "Contrast", min: -100, max: 100, step: 5 },
  { key: "saturation", name: "Color", min: -100, max: 100, step: 5 },
  { key: "fade", name: "Fade", min: 0, max: 100, step: 5 },
  { key: "vignette", name: "Dark edges", min: 0, max: 100, step: 5 },
  { key: "grain", name: "Grain", min: 0, max: 100, step: 5 },
] as const;

type Props = {
  settings: BoothSettings;
  photoId: string | undefined;
  onChange: (settings: BoothSettings) => void;
};

export function FiltersPanel({ settings, photoId, onChange }: Props) {
  const { filters, brightness } = settings;
  const [selectedId, setSelectedId] = useState("");
  const selected = filters.find((filter) => filter.id === selectedId) ?? filters[0];
  const look = useMemo(
    () => withBrightness(selected ? toLook(selected) : FILTERS[0], brightness),
    [selected, brightness],
  );
  const change = (part: Partial<CustomFilter>) =>
    onChange({ ...settings, filters: filters.map((filter) => (filter === selected ? { ...filter, ...part } : filter)) });

  function add() {
    const filter = newFilter(filters);
    onChange({ ...settings, filters: [...filters, filter] });
    setSelectedId(filter.id);
  }

  return (
    <div className="grid grid-cols-2 items-start gap-6">
      <div className="grid gap-4">
        <LookPreview photoId={photoId} look={look} />
        <ToggleGroup
          aria-label="Custom filters"
          value={selected ? [selected.id] : []}
          onValueChange={([id]) => id && setSelectedId(id)}
          className="grid w-full grid-cols-3"
        >
          {filters.map((filter) => (
            <ToggleGroupItem
              key={filter.id}
              value={filter.id}
              variant="outline"
              className="h-16 min-w-0 px-2 text-lg aria-pressed:bg-foreground aria-pressed:text-background"
            >
              <span className="truncate">{filter.name || "No name"}</span>
            </ToggleGroupItem>
          ))}
          {filters.length < MAX_FILTERS && (
            <Button variant="secondary" className="h-16 px-2 text-lg" onClick={add}>
              <Plus aria-hidden />
              Add filter
            </Button>
          )}
        </ToggleGroup>
      </div>
      {selected ? (
        <div className="grid">
          <div className="mb-2 flex items-center gap-3">
            <Label htmlFor="filter-name" className="text-lg">
              Name
            </Label>
            <Input
              id="filter-name"
              className="h-16 text-xl md:text-xl"
              maxLength={12}
              autoComplete="off"
              value={selected.name}
              onChange={(event) => change({ name: event.target.value })}
            />
            <Button
              variant="outline"
              className="size-16"
              aria-label={`Delete ${selected.name}`}
              onClick={() => onChange({ ...settings, filters: filters.filter((filter) => filter !== selected) })}
            >
              <Trash2 className="size-6" aria-hidden />
            </Button>
          </div>
          {SLIDERS.map(({ key, name, min, max, step }) => (
            <div key={key} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3">
              <span id={`slider-${key}`} className="text-lg">
                {name}
              </span>
              <Slider
                aria-labelledby={`slider-${key}`}
                min={min}
                max={max}
                step={step}
                value={[selected[key]]}
                onValueChange={(value) => change({ [key]: Array.isArray(value) ? value[0] : value })}
                className="[&_[data-slot=slider-control]]:h-12 [&_[data-slot=slider-thumb]]:size-9"
              />
              <output className="text-right text-lg tabular-nums">{min < 0 && selected[key] > 0 ? `+${selected[key]}` : selected[key]}</output>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xl text-muted-foreground">Add a filter, then set how it looks. Guests see it after the built-in ones.</p>
      )}
    </div>
  );
}
