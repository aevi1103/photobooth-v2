import { useId } from "react";
import { Choice } from "@/components/choice";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props<K extends string> = {
  name: string;
  value: string;
  placeholder?: string;
  maxLength: number;
  font: string;
  fonts: Record<K, string>;
  fontOf: (font: K) => string;
  onChange: (value: string) => void;
  onFont: (font: K) => void;
};

export function TextField<K extends string>(props: Props<K>) {
  const { name, value, placeholder, maxLength, font, fonts, fontOf, onChange, onFont } = props;
  const id = useId();
  return (
    <div className="grid grid-cols-[3fr_2fr] gap-3">
      <div className="grid gap-0.5">
        <Label htmlFor={id} className="font-normal text-base text-muted-foreground">
          {name}
        </Label>
        <Input
          id={id}
          className="h-16 px-5 text-lg md:text-lg"
          maxLength={maxLength}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={({ target }) => onChange(target.value)}
        />
      </div>
      <Choice
        name={`${name} font`}
        value={font}
        options={fonts}
        fontOf={fontOf}
        onChange={onFont}
      />
    </div>
  );
}
