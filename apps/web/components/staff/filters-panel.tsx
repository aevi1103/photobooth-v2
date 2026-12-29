"use client";

import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { LookPreview } from "@/components/staff/look-preview";
import { SliderRow } from "@/components/staff/slider-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FILTERS } from "@/lib/filters";
import { CHROME, type CustomFilter, FILMS, NEUTRAL, newFilter, toLook, WHITE_BALANCES, withBrightness } from "@/lib/look";
import type { BoothSettings } from "@/lib/booth-settings";

const MAX_FILTERS = 20;
const NAME_LENGTH = 18;

type SliderKey = { [K in keyof CustomFilter]: CustomFilter[K] extends number ? (number extends CustomFilter[K] ? K : never) : never }[keyof CustomFilter];
/** `scale` turns the number on the screen into the stored one. */
type SliderSetting = { key: SliderKey; name: string; min: number; max: number; step: number; whole?: boolean; scale?: number };

// Names and order as printed in Fujifilm recipes.
const RECIPE: SliderSetting[] = [
  { key: "red", name: "WB Red", min: -9, max: 9, step: 1, whole: true },
  { key: "blue", name: "WB Blue", min: -9, max: 9, step: 1, whole: true },
  { key: "highlight", name: "Highlight", min: -2, max: 4, step: 1, whole: true },
  { key: "shadow", name: "Shadow", min: -2, max: 4, step: 1, whole: true },
  { key: "saturation", name: "Color", min: -10, max: 10, step: 0.5, scale: 10 }, // Fujifilm stops at 4
  { key: "sharpness", name: "Sharpness", min: -4, max: 4, step: 1, whole: true },
  { key: "noise", name: "Noise Reduction/ High ISO NR", min: -4, max: 4, step: 1, whole: true },
  { key: "brightness", name: "Exposure Compensation", min: -2, max: 2, step: 0.1, scale: 50 },
];
const EXTRAS: SliderSetting[] = [
  { key: "green", name: "WB Green", min: -9, max: 9, step: 1, whole: true },
  { key: "warmth", name: "Warmth", min: -100, max: 100, step: 5, whole: true },
  { key: "contrast", name: "Contrast", min: -100, max: 100, step: 5, whole: true },
  { key: "grain", name: "Grain amount", min: 0, max: 100, step: 5, whole: true },
  { key: "fade", name: "Fade", min: 0, max: 100, step: 5, whole: true },
  { key: "vignette", name: "Dark edges", min: 0, max: 100, step: 5, whole: true },
];

const names = <K extends string>(options: Record<K, { name: string }>) =>
  Object.fromEntries(Object.entries<{ name: string }>(options).map(([key, { name }]) => [key, name])) as Record<K, string>;
const FILM_NAMES = names(FILMS);
const WB_NAMES = names(WHITE_BALANCES);
const CHROME_NAMES = names(CHROME);
const RANGE_NAMES = { 100: "DR100", 200: "DR200", 400: "DR400" };
const GRAIN_NAMES = { 0: "Off", 20: "Weak", 40: "Strong" };

type ChoiceProps<K extends string> = {
  name: string;
  /** Shown as "Custom" if it is not one of the options. */
  value: string;
  options: Record<K, string>;
  onChange: (value: K) => void;
};

function Choice<K extends string>({ name, value, options, onChange }: ChoiceProps<K>) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-0.5">
      <span id={id} className="text-base text-muted-foreground">
        {name}
      </span>
      <Select value={value} onValueChange={(next) => next && onChange(next as K)}>
        <SelectTrigger aria-labelledby={id} className="w-full min-w-0 text-lg data-[size=default]:h-16">
          <SelectValue>{(options as Record<string, string>)[value] ?? "Custom"}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {Object.entries<string>(options).map(([key, label]) => (
            <SelectItem key={key} value={key} className="h-12 text-lg">
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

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

  const sliders = (settings: SliderSetting[]) =>
    settings.map(({ key, scale = 1, ...limits }) => (
      <SliderRow
        key={`${selected.id}-${key}`}
        {...limits}
        value={Math.round((selected[key] / scale) * 100) / 100}
        onChange={(value) => change({ [key]: Math.round(value * scale) })}
      />
    ));

  return (
    <div className="grid grid-cols-3 grid-rows-[auto_1fr] items-start gap-x-6 gap-y-3">
      <div className="row-span-2 grid gap-4">
        <LookPreview photoId={photoId} look={look} />
        <ToggleGroup
          aria-label="Custom filters"
          value={selected ? [selected.id] : []}
          onValueChange={([id]) => id && setSelectedId(id)}
          data-scrolls
          className="-m-1 grid max-h-74 w-[calc(100%+0.5rem)] grid-cols-2 overflow-y-auto p-1 2xl:max-h-110"
        >
          {filters.length < MAX_FILTERS && (
            <Button variant="secondary" className="h-16 px-2 text-lg" onClick={add}>
              <Plus aria-hidden />
              Add filter
            </Button>
          )}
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
        </ToggleGroup>
      </div>
      {selected ? (
        <>
          <div className="grid gap-2">
            <div className="flex items-center gap-2">
              <Input
                aria-label="Name"
                className="h-16 text-xl md:text-xl"
                maxLength={NAME_LENGTH}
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
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              <Choice name="Film Simulation" value={selected.film} options={FILM_NAMES} onChange={(film) => change({ film })} />
              <Choice
                name="Dynamic Range"
                value={String(selected.dynamic_range)}
                options={RANGE_NAMES as Record<string, string>}
                onChange={(range) => change({ dynamic_range: Number(range) as CustomFilter["dynamic_range"] })}
              />
              <Choice
                name="Grain Effect"
                value={String(selected.grain)}
                options={GRAIN_NAMES as Record<string, string>}
                onChange={(grain) => change({ grain: Number(grain) })}
              />
              <Choice name="Color Chrome Effect" value={selected.chrome} options={CHROME_NAMES} onChange={(chrome) => change({ chrome })} />
              <Choice name="WB" value={selected.wb} options={WB_NAMES} onChange={(wb) => change({ wb })} />
              <Button variant="secondary" className="h-16 self-end text-lg" onClick={() => change(NEUTRAL)}>
                <RotateCcw aria-hidden />
                Reset all
              </Button>
            </div>
          </div>
          <div>{sliders(RECIPE)}</div>
          <div className="col-span-2 col-start-2 grid grid-cols-2 gap-x-6 border-t pt-3">{sliders(EXTRAS)}</div>
        </>
      ) : (
        <p className="col-span-2 text-xl text-muted-foreground">
          Add a filter, then set how it looks. Guests see it after the built-in ones.
        </p>
      )}
    </div>
  );
}
