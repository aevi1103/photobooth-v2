import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props<T> = {
  name: string;
  hint: string;
  value: T;
  steps: T[];
  less?: string;
  more?: string;
  format?: (value: T) => string;
  onChange: (value: T) => void;
};

export function Stepper<T>(props: Props<T>) {
  const { name, hint, value, steps, format = String, onChange } = props;
  const { less = "darker", more = "brighter" } = props;
  const position = steps.indexOf(value);
  return (
    <fieldset aria-label={name} className="flex min-w-0 items-center gap-3">
      <div className="mr-auto min-w-0">
        <div className="text-xl font-medium">{name}</div>
        <div className="text-base text-muted-foreground">{hint}</div>
      </div>
      <Button
        variant="secondary"
        className="size-16"
        aria-label={`${name}: ${less}`}
        disabled={position <= 0}
        onClick={() => onChange(steps[position - 1])}
      >
        <Minus className="size-7" aria-hidden />
      </Button>
      <output className="w-20 text-center text-2xl font-bold tabular-nums">{format(value)}</output>
      <Button
        variant="secondary"
        className="size-16"
        aria-label={`${name}: ${more}`}
        disabled={position === steps.length - 1}
        onClick={() => onChange(steps[position + 1])}
      >
        <Plus className="size-7" aria-hidden />
      </Button>
    </fieldset>
  );
}
