"use client";

import { Minus, Plus } from "lucide-react";
import { useMemo } from "react";
import { LookPreview } from "@/components/staff/look-preview";
import { Button } from "@/components/ui/button";
import type { BoothSettings, Choices } from "@/lib/booth-settings";
import { FILTERS } from "@/lib/filters";
import { withBrightness } from "@/lib/look";

const COUNTDOWN = [3, 4, 5, 6, 7, 8, 9, 10];
const BRIGHTNESS = Array.from({ length: 21 }, (_, i) => (i - 10) * 10);

type StepperProps<T> = {
  name: string;
  hint: string;
  value: T;
  /** From `less` to `more`. */
  steps: T[];
  less?: string;
  more?: string;
  label?: (value: T) => string;
  onChange: (value: T) => void;
};

function Stepper<T>({
  name,
  hint,
  value,
  steps,
  less = "darker",
  more = "brighter",
  label = String,
  onChange,
}: StepperProps<T>) {
  const at = steps.indexOf(value);
  return (
    <div role="group" aria-label={name} className="flex items-center gap-3">
      <div className="mr-auto min-w-0">
        <div className="text-xl font-medium">{name}</div>
        <div className="text-base text-muted-foreground">{hint}</div>
      </div>
      <Button
        variant="secondary"
        className="size-16"
        aria-label={`${name}: ${less}`}
        disabled={at <= 0}
        onClick={() => onChange(steps[at - 1])}
      >
        <Minus className="size-7" aria-hidden />
      </Button>
      <output className="w-20 text-center text-2xl font-bold tabular-nums">{label(value)}</output>
      <Button
        variant="secondary"
        className="size-16"
        aria-label={`${name}: ${more}`}
        disabled={at === steps.length - 1}
        onClick={() => onChange(steps[at + 1])}
      >
        <Plus className="size-7" aria-hidden />
      </Button>
    </div>
  );
}

type Props = {
  settings: BoothSettings;
  choices: Choices;
  photoId: string | undefined;
  onChange: (settings: BoothSettings) => void;
};

export function CameraPanel({ settings, choices, photoId, onChange }: Props) {
  const { exposure, brightness, countdown } = settings;
  const look = useMemo(() => withBrightness(FILTERS[0], brightness), [brightness]);
  const expose = (change: Partial<BoothSettings["exposure"]>) =>
    onChange({ ...settings, exposure: { ...exposure, ...change } });
  // The service lists every value from small to large number; a slow shutter and a wide aperture are the bright ends.
  const steps = useMemo(
    () => ({
      shutter: [...choices.shutter].reverse(),
      aperture: [...choices.aperture].reverse(),
      iso: choices.iso,
    }),
    [choices],
  );

  return (
    <div className="grid grid-cols-2 items-start gap-6">
      <div className="grid gap-5">
        <Stepper
          name="Aperture"
          hint="Flash and room light"
          value={exposure.aperture}
          steps={steps.aperture}
          onChange={(aperture) => expose({ aperture })}
        />
        <Stepper
          name="ISO"
          hint="Flash and room light"
          value={exposure.iso}
          steps={steps.iso}
          onChange={(iso) => expose({ iso })}
        />
        <Stepper
          name="Shutter"
          hint="Room light only"
          value={exposure.shutter}
          steps={steps.shutter}
          onChange={(shutter) => expose({ shutter })}
        />
        <Stepper
          name="Brightness"
          hint="Added by the app"
          value={brightness}
          steps={BRIGHTNESS}
          label={(value) => (value > 0 ? `+${value}` : String(value))}
          onChange={(value) => onChange({ ...settings, brightness: value })}
        />
        <Stepper
          name="Countdown"
          hint="Seconds, with beeps"
          value={countdown}
          steps={COUNTDOWN}
          less="shorter"
          more="longer"
          onChange={(value) => onChange({ ...settings, countdown: value })}
        />
      </div>
      <div className="grid gap-3">
        <LookPreview photoId={photoId} look={look} />
        <p className="text-base text-muted-foreground">
          Brightness shows here at once. For the others, press Save and then Test shot.
        </p>
      </div>
    </div>
  );
}
