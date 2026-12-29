import { cn } from "cn";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type Props<K extends string> = {
  name: string;
  value: string;
  options: Record<K, string>;
  className: string;
  onChange: (value: K) => void;
};

export function ToggleChoice<K extends string>(props: Props<K>) {
  const { name, value, options, className, onChange } = props;
  return (
    <ToggleGroup
      aria-label={name}
      variant="choice"
      size="touch"
      value={[value]}
      onValueChange={([next]) => next && onChange(next as K)}
      className={cn("grid w-full", className)}
    >
      {Object.entries<string>(options).map(([key, label]) => (
        <ToggleGroupItem key={key} value={key}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
