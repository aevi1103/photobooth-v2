import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CustomFilter } from "../types/look";

type Props = {
  custom: CustomFilter | undefined;
  saving: boolean;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
};

export function FilterActions({ custom, saving, onDelete, onCancel, onSave }: Props) {
  return (
    <div className="flex gap-3">
      {custom && (
        <Button
          variant="outline"
          className="size-16"
          aria-label={`Delete ${custom.name}`}
          disabled={saving}
          onClick={onDelete}
        >
          <Trash2 className="size-6" aria-hidden />
        </Button>
      )}
      <Button
        variant="outline"
        className="h-16 flex-1 text-xl"
        disabled={saving}
        onClick={onCancel}
      >
        Cancel
      </Button>
      <Button
        className="h-16 flex-1 text-xl"
        disabled={saving || custom?.name.trim() === ""}
        onClick={onSave}
      >
        {saving ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}
