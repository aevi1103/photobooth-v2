import type { Orientation } from "@/lib/orientation";
import { LiveFrame } from "./live-frame";
import { OrientationChoice } from "./orientation-choice";

type Props = { orientation: Orientation; onChange: (orientation: Orientation) => void };

export function OrientationPanel({ orientation, onChange }: Props) {
  return (
    <div className="grid h-full grid-cols-[2fr_3fr] grid-rows-[minmax(0,1fr)] gap-6 p-1">
      <OrientationChoice orientation={orientation} onChange={onChange} />
      <LiveFrame orientation={orientation} />
    </div>
  );
}
