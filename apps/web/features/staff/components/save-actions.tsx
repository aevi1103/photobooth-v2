import { Button } from "@/components/ui/button";
import type { Settings } from "../hooks/use-settings";

export function SaveActions({ settings, onSaved }: { settings: Settings; onSaved: () => void }) {
  const { saving, nameless, undo, save } = settings;
  return (
    <>
      <Button
        variant="outline"
        size="touch"
        className="h-16 px-5 text-xl 2xl:px-10"
        disabled={saving}
        onClick={undo}
      >
        Undo
      </Button>
      <Button
        size="touch"
        className="h-16 px-5 text-xl 2xl:px-10"
        disabled={saving || nameless}
        onClick={() => save().then(onSaved)}
      >
        {saving ? "Saving…" : "Save"}
      </Button>
    </>
  );
}
