"use client";

import { RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { useId, useMemo } from "react";
import { LookPreview } from "@/components/staff/look-preview";
import { SliderRow } from "@/components/staff/slider-row";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHROME, type CustomFilter, FILMS, findFilter, NEUTRAL, WHITE_BALANCES, withBrightness } from "@/lib/look";
import { cn } from "cn";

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

type FieldsProps = { filter: CustomFilter; onChange: (part: Partial<CustomFilter>) => void };

function FilterFields({ filter, onChange: change }: FieldsProps) {
  const sliders = (settings: SliderSetting[]) =>
    settings.map(({ key, scale = 1, ...limits }) => (
      <SliderRow
        key={key}
        {...limits}
        value={Math.round((filter[key] / scale) * 100) / 100}
        onChange={(value) => change({ [key]: Math.round(value * scale) })}
      />
    ));

  return (
    <>
      <div className="grid gap-2">
        <Input
          aria-label="Name"
          className="h-16 text-xl md:text-xl"
          maxLength={NAME_LENGTH}
          autoComplete="off"
          value={filter.name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Choice name="Film Simulation" value={filter.film} options={FILM_NAMES} onChange={(film) => change({ film })} />
          <Choice
            name="Dynamic Range"
            value={String(filter.dynamic_range)}
            options={RANGE_NAMES as Record<string, string>}
            onChange={(range) => change({ dynamic_range: Number(range) as CustomFilter["dynamic_range"] })}
          />
          <Choice
            name="Grain Effect"
            value={String(filter.grain)}
            options={GRAIN_NAMES as Record<string, string>}
            onChange={(grain) => change({ grain: Number(grain) })}
          />
          <Choice name="Color Chrome Effect" value={filter.chrome} options={CHROME_NAMES} onChange={(chrome) => change({ chrome })} />
          <Choice name="WB" value={filter.wb} options={WB_NAMES} onChange={(wb) => change({ wb })} />
          <Button variant="secondary" className="h-16 self-end text-lg" onClick={() => change(NEUTRAL)}>
            <RotateCcw aria-hidden />
            Reset all
          </Button>
        </div>
      </div>
      <div>{sliders(RECIPE)}</div>
      <div className="col-span-2 col-start-2 grid grid-cols-2 gap-x-6 border-t pt-3">{sliders(EXTRAS)}</div>
    </>
  );
}

type Props = {
  id: string;
  /** Undefined for a built-in filter, which can only be turned on or off. */
  custom: CustomFilter | undefined;
  brightness: number;
  photoId: string | undefined;
  shown: boolean;
  saving: boolean;
  error: string;
  onShow: (shown: boolean) => void;
  onChange: (part: Partial<CustomFilter>) => void;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
};

export function FilterDialog(props: Props) {
  const { id, custom, brightness, photoId, shown, saving, error, onShow, onChange, onDelete, onCancel, onSave } = props;
  const look = useMemo(() => findFilter(id, custom ? [custom] : []), [id, custom]);
  const picture = useMemo(() => withBrightness(look, brightness), [look, brightness]);

  return (
    // A touch beside the dialog must not throw the changes away.
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "max-h-[calc(100dvh-2rem)] items-start gap-x-6 gap-y-3 overflow-y-auto select-none",
          custom ? "grid-cols-3 grid-rows-[auto_1fr] sm:max-w-[min(calc(100%-2rem),110rem)]" : "sm:max-w-2xl",
        )}
      >
        <div className="row-span-2 grid gap-3">
          <DialogTitle className="truncate text-2xl leading-tight">{look.name || "No name"}</DialogTitle>
          <LookPreview photoId={photoId} look={picture} />
          <label className="flex h-16 items-center gap-4 text-xl">
            <Checkbox className="size-8 [&_svg]:size-6!" checked={shown} disabled={id === "none"} onCheckedChange={onShow} />
            Guests can pick it
          </label>
          {error && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertTitle className="text-base">{error}</AlertTitle>
            </Alert>
          )}
          <div className="flex gap-3">
            {custom && (
              <Button variant="outline" className="size-16" aria-label={`Delete ${custom.name}`} disabled={saving} onClick={onDelete}>
                <Trash2 className="size-6" aria-hidden />
              </Button>
            )}
            <Button variant="outline" className="h-16 flex-1 text-xl" disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
            <Button className="h-16 flex-1 text-xl" disabled={saving || custom?.name.trim() === ""} onClick={onSave}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
        {custom && <FilterFields filter={custom} onChange={onChange} />}
      </DialogContent>
    </Dialog>
  );
}
