import { cn } from "cn";
import { Preview } from "@/components/preview";
import { Waves } from "@/components/waves";
import type { Orientation } from "@/lib/orientation";

type Props = { orientation: Orientation; posing: boolean; covered: boolean };

export function LiveStage({ orientation, posing, covered }: Props) {
  return (
    <div className="absolute inset-0 isolate grid place-items-center">
      <div className="absolute inset-0 bg-neutral-950">
        <Waves paused={covered} />
      </div>
      <div
        className={cn(
          "relative h-[min(80dvh,58vw)] motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out",
          posing ? "scale-100" : "scale-90",
        )}
      >
        <div className="absolute inset-0 rounded-[3rem] shadow-[0_0_5rem_rgb(255_255_255/25%)] motion-safe:animate-pulse" />
        <div className="relative h-full overflow-hidden rounded-[3rem] shadow-2xl">
          <Preview orientation={orientation} />
        </div>
      </div>
    </div>
  );
}
