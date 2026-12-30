import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type Props = {
  value: string;
  colors: Record<string, string>;
  hasDefault: boolean;
  onChange: (color: string) => void;
};

export function QuickColors({ value, colors, hasDefault, onChange }: Props) {
  return (
    <ToggleGroup
      aria-label="Quick colors"
      variant="choice"
      size="touch"
      value={[value]}
      onValueChange={([next]) => next && onChange(next)}
      className="grid w-full grid-cols-5"
    >
      {hasDefault && (
        <ToggleGroupItem value="default" className="col-span-2">
          Default
        </ToggleGroupItem>
      )}
      {Object.entries(colors).map(([name, color]) => (
        <ToggleGroupItem key={color} value={color} aria-label={name} className="px-0">
          <span aria-hidden className="size-9 rounded-full border" style={{ background: color }} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
