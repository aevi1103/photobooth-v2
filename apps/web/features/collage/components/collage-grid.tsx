import { Choice } from "@/components/choice";
import type { Orientation } from "@/lib/orientation";
import { columnCounts, suggestedColumns } from "../lib/layout";
import type { Collage, Texts } from "../types/collage";

type Props = {
  collage: Collage;
  texts: Texts;
  orientation: Orientation;
  onChange: (part: Partial<Collage>) => void;
};

export function CollageGrid({ collage, texts, orientation, onChange }: Props) {
  const grids: Record<string, string> = {
    0: `Auto (${suggestedColumns(collage, texts, orientation)})`,
    ...Object.fromEntries(columnCounts(collage.photos).map((count) => [count, String(count)])),
  };
  return (
    <Choice
      name="Grid columns"
      value={String(collage.columns)}
      options={grids}
      onChange={(columns) => onChange({ columns: Number(columns) })}
    />
  );
}
