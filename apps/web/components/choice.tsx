import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const names = <K extends string>(options: Record<K, { name: string }>) =>
  Object.fromEntries(
    Object.entries<{ name: string }>(options).map(([key, { name }]) => [key, name]),
  ) as Record<K, string>;

type Props<K extends string> = {
  name: string;
  value: string;
  options: Record<K, string>;
  fontOf?: (value: K) => string;
  onChange: (value: K) => void;
};

export function Choice<K extends string>({ name, value, options, fontOf, onChange }: Props<K>) {
  const id = useId();
  const label = (options as Record<string, string>)[value] ?? "Custom";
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
          <SelectValue>{label}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {Object.entries<string>(options).map(([key, optionLabel]) => (
            <SelectItem
              key={key}
              value={key}
              className="h-12 text-lg"
              style={{ fontFamily: fontOf?.(key as K) }}
            >
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
