"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  addFilter,
  allFilterIds,
  changeFilter,
  isShown,
  removeFilter,
  showFilter,
} from "../lib/filter-list";
import type { BoothLook } from "../types/look";
import { FilterDialog } from "./filter-dialog";
import { FilterTable } from "./filter-table";

const MAX_FILTERS = 20;

type Props = {
  look: BoothLook;
  photoId: string | undefined;
  saving: boolean;
  error: string;
  onChange: (part: Partial<BoothLook>) => void;
  onSave: () => Promise<boolean>;
};

export function FiltersPanel({ look, photoId, saving, error, onChange, onSave }: Props) {
  const { filters, hidden, brightness } = look;
  const [editing, setEditing] = useState<{ id: string; before: Partial<BoothLook> } | null>(null);
  const ids = allFilterIds(look);
  const open = (id: string) => setEditing({ id, before: { filters, hidden } });
  const close = () => setEditing(null);

  function add() {
    const { id, change } = addFilter(look);
    onChange(change);
    open(id);
  }

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3">
      <div className="flex h-16 items-center justify-between">
        <p className="text-xl text-muted-foreground">
          {ids.filter((id) => isShown(look, id)).length} of {ids.length} filters on
        </p>
        {filters.length < MAX_FILTERS && (
          <Button variant="secondary" className="h-16 px-6 text-xl" onClick={add}>
            <Plus aria-hidden />
            Add filter
          </Button>
        )}
      </div>
      <div
        data-scrolls
        className="min-h-0 rounded-md border *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-y-auto"
      >
        <FilterTable
          key={photoId}
          look={look}
          photoId={photoId}
          onChange={onChange}
          onOpen={open}
        />
      </div>
      {editing && (
        <FilterDialog
          id={editing.id}
          custom={filters.find((filter) => filter.id === editing.id)}
          brightness={brightness}
          photoId={photoId}
          shown={isShown(look, editing.id)}
          saving={saving}
          error={error}
          onShow={(shown) => onChange(showFilter(look, editing.id, shown))}
          onChange={(part) => onChange(changeFilter(look, editing.id, part))}
          onDelete={() => {
            onChange(removeFilter(look, editing.id));
            close();
          }}
          onCancel={() => {
            onChange(editing.before);
            close();
          }}
          onSave={async () => {
            if (await onSave()) close();
          }}
        />
      )}
    </div>
  );
}
