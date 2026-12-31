import { Button } from "@/components/ui/button";
import { useDashboardStore } from "../stores/dashboard-store";
import { isNameless, useSettingsStore } from "../stores/settings-store";

export function SaveActions() {
  const saving = useSettingsStore((state) => state.saving);
  const nameless = useSettingsStore(isNameless);
  const undo = useSettingsStore((state) => state.undo);
  const save = useSettingsStore((state) => state.save);
  const refresh = useDashboardStore((state) => state.refresh);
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
        onClick={() => save().then(refresh)}
      >
        {saving ? "Saving…" : "Save"}
      </Button>
    </>
  );
}
