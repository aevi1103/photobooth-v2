"use client";

import { useState } from "react";
import {
  addFilter,
  changeFilter,
  isShown,
  removeFilter,
  setDefaultFilter,
  showFilter,
} from "../lib/filter-list";
import { defaultFilter } from "../lib/look";
import type { BoothLook } from "../types/look";
import { FilterDialog } from "./filter-dialog";
import { FilterTable } from "./filter-table";
import { FiltersToolbar } from "./filters-toolbar";

type Props = {
  look: BoothLook;
  photoId: string | undefined;
  saving: boolean;
  error: string;
  onChange: (part: Partial<BoothLook>) => void;
  onSave: () => Promise<boolean>;
};

export function FiltersPanel({ look, photoId, saving, error, onChange, onSave }: Props) {
  const { filters, hidden, default_filter, brightness } = look;
  const [editing, setEditing] = useState<{ id: string; before: Partial<BoothLook> } | null>(null);
  const open = (id: string) => setEditing({ id, before: { filters, hidden, default_filter } });
  const close = () => setEditing(null);

  function add() {
    const { id, change } = addFilter(look);
    onChange(change);
    open(id);
  }

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3">
      <FiltersToolbar look={look} onChange={onChange} onAdd={add} />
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
          isDefault={editing.id === defaultFilter(look)}
          saving={saving}
          error={error}
          onShow={(shown) => onChange(showFilter(look, editing.id, shown))}
          onSetDefault={() => onChange(setDefaultFilter(look, editing.id))}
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
