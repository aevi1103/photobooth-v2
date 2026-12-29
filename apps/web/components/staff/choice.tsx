import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** The names of a set of choices. */
export const names = <K extends string>(options: Record<K, { name: string }>) =>
  Object.fromEntries(
    Object.entries<{ name: string }>(options).map(([key, { name }]) => [key, name]),
  ) as Record<K, string>;

type ChoiceProps<K extends string> = {
  name: string;
  /** Shown as "Custom" if it is not one of the options. */
  value: string;
  options: Record<K, string>;
  /** The font to show an option in. */
  font?: (value: K) => string;
  onChange: (value: K) => void;
};

/** A named dropdown. */
export function Choice<K extends string>({ name, value, options, font, onChange }: ChoiceProps<K>) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-0.5">
      <span id={id} className="text-base text-muted-foreground">
        {name}
      </span>
      <Select value={value} onValueChange={(next) => next && onChange(next as K)}>
        <SelectTrigger
          aria-labelledby={id}
          className="w-full min-w-0 text-lg data-[size=default]:h-16"
        >
          <SelectValue>{(options as Record<string, string>)[value] ?? "Custom"}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {Object.entries<string>(options).map(([key, label]) => (
            <SelectItem
              key={key}
              value={key}
              className="h-12 text-lg"
              style={{ fontFamily: font?.(key as K) }}
            >
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
