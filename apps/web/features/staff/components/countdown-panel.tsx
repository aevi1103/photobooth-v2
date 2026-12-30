import { Stepper } from "./stepper";

const COUNTDOWN_SECONDS = [3, 4, 5, 6, 7, 8, 9, 10];

type Props = { countdown: number; onChange: (countdown: number) => void };

export function CountdownPanel({ countdown, onChange }: Props) {
  return (
    <div className="max-w-2xl p-1">
      <Stepper
        name="Countdown"
        hint="Seconds before each photo, with beeps"
        value={countdown}
        steps={COUNTDOWN_SECONDS}
        less="shorter"
        more="longer"
        onChange={onChange}
      />
    </div>
  );
}
