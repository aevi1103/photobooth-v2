import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = { canRetake: boolean; saving: boolean; onRetake: () => void; onDone: () => void };

export function ReviewActions({ canRetake, saving, onRetake, onDone }: Props) {
  return (
    <div className="flex gap-4 *:flex-1 *:px-4">
      {canRetake && (
        <Button variant="secondary" size="touch" disabled={saving} onClick={onRetake}>
          <RotateCcw aria-hidden />
          Retake
        </Button>
      )}
      <Button size="touch" disabled={saving} onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
