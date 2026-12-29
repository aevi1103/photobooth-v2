import { LookPreview } from "@/features/filters/components/look-preview";
import { FILTERS } from "@/features/filters/constants/filters";
import { withBrightness } from "@/features/filters/lib/look";
import type { BoothSettings, Choices } from "../types/staff";
import { Stepper } from "./stepper";

const COUNTDOWN_SECONDS = [3, 4, 5, 6, 7, 8, 9, 10];
const BRIGHTNESS = Array.from({ length: 21 }, (_, i) => (i - 10) * 10);
const [ORIGINAL] = FILTERS;

const darkToBright = ({ shutter, aperture, iso }: Choices): Choices => ({
  shutter: shutter.toReversed(),
  aperture: aperture.toReversed(),
  iso,
});

type Props = {
  settings: BoothSettings;
  choices: Choices;
  photoId: string | undefined;
  onChange: (part: Partial<BoothSettings>) => void;
};

export function CameraPanel({ settings, choices, photoId, onChange }: Props) {
  const { exposure, brightness, countdown } = settings;
  const steps = darkToBright(choices);
  const expose = (part: Partial<BoothSettings["exposure"]>) =>
    onChange({ exposure: { ...exposure, ...part } });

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
          format={(value) => (value > 0 ? `+${value}` : String(value))}
          onChange={(value) => onChange({ brightness: value })}
        />
        <Stepper
          name="Countdown"
          hint="Seconds, with beeps"
          value={countdown}
          steps={COUNTDOWN_SECONDS}
          less="shorter"
          more="longer"
          onChange={(value) => onChange({ countdown: value })}
        />
      </div>
      <div className="grid gap-3">
        <LookPreview photoId={photoId} look={withBrightness(ORIGINAL, brightness)} />
        <p className="text-base text-muted-foreground">
          Brightness shows here at once. For the others, press Save and then Test shot.
        </p>
      </div>
    </div>
  );
}
