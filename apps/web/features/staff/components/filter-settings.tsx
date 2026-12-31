import { FiltersPanel } from "@/features/filters/components/filters-panel";
import type { BoothLook } from "@/features/filters/types/look";
import { useSettingsStore } from "../stores/settings-store";

type Props = { look: BoothLook; photoId: string | undefined };

export function FilterSettings({ look, photoId }: Props) {
  const saving = useSettingsStore((state) => state.saving);
  const error = useSettingsStore((state) => state.error);
  const edit = useSettingsStore((state) => state.edit);
  const save = useSettingsStore((state) => state.save);
  return (
    <FiltersPanel
      look={look}
      photoId={photoId}
      saving={saving}
      error={error}
      onChange={edit}
      onSave={save}
    />
  );
}
