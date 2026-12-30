import { Preview } from "@/components/preview";
import { isUpright, type Orientation } from "@/lib/orientation";

export function LiveFrame({ orientation }: { orientation: Orientation }) {
  return (
    <div className={isUpright(orientation) ? "h-full min-h-0" : "aspect-3/2 w-full"}>
      <Preview orientation={orientation} />
    </div>
  );
}
