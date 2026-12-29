import { cn } from "cn";
import { Preview } from "@/components/preview";
import { PatternWaves } from "@/components/ui/pattern-waves";

export function LiveStage({ posing, covered }: { posing: boolean; covered: boolean }) {
  return (
    <div className="absolute inset-0 isolate grid place-items-center">
      <div className="absolute inset-0">
        <PatternWaves fade="none" interactive={false} paused={covered} />
        <div className="absolute inset-0 bg-primary mix-blend-multiply" />
      </div>
      <div
        className={cn(
          "relative h-[min(72dvh,58vw)] motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out",
          posing ? "scale-100" : "scale-90",
        )}
      >
        <div className="absolute inset-0 rounded-[calc(var(--radius)*2)] shadow-[0_0_5rem_var(--primary)] motion-safe:animate-pulse" />
        <div className="relative h-full overflow-hidden rounded-[calc(var(--radius)*2)] border-8 border-white shadow-2xl 2xl:border-12">
          <Preview />
        </div>
      </div>
    </div>
  );
}
