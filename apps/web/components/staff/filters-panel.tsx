"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { FilterDialog } from "@/components/staff/filter-dialog";
import { LookThumbnail, usePhoto } from "@/components/staff/look-preview";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BoothSettings } from "@/lib/booth-settings";
import { FILTERS } from "@/lib/filters";
import {
  type CustomFilter,
  FILMS,
  findFilter,
  guestFilters,
  newFilter,
  withBrightness,
} from "@/lib/look";

const MAX_FILTERS = 20;

type Props = {
  settings: BoothSettings;
  photoId: string | undefined;
  saving: boolean;
  error: string;
  onChange: (settings: BoothSettings) => void;
  /** Resolves to whether it worked. */
  onSave: () => Promise<boolean>;
};

export function FiltersPanel({ settings, photoId, saving, error, onChange, onSave }: Props) {
  const { filters, hidden, brightness } = settings;
  const photo = usePhoto(photoId, 240);
  // `before` is what Cancel goes back to.
  const [open, setOpen] = useState<{ id: string; before: BoothSettings } | null>(null);
  const rows = useMemo(
    () =>
      [...FILTERS, ...filters].map(({ id }) => {
        const look = findFilter(id, filters);
        const custom = filters.find((filter) => filter.id === id);
        return { id, name: look.name, custom, look: withBrightness(look, brightness) };
      }),
    [filters, brightness],
  );
  const on = guestFilters(settings).length;
  const custom = filters.find((filter) => filter.id === open?.id);

  const show = (id: string, shown: boolean) =>
    onChange({
      ...settings,
      hidden: shown ? hidden.filter((other) => other !== id) : [...hidden, id],
    });
  const change = (part: Partial<CustomFilter>) =>
    onChange({
      ...settings,
      filters: filters.map((filter) => (filter === custom ? { ...filter, ...part } : filter)),
    });

  function add() {
    const filter = newFilter(filters);
    onChange({ ...settings, filters: [...filters, filter] });
    setOpen({ id: filter.id, before: settings });
  }

  function remove(id: string) {
    onChange({
      ...settings,
      filters: filters.filter((filter) => filter.id !== id),
      hidden: hidden.filter((other) => other !== id),
    });
    setOpen(null);
  }

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3">
      <div className="flex h-16 items-center justify-between">
        <p className="text-xl text-muted-foreground">
          {on} of {rows.length} filters on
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
        <Table className="text-xl">
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead className="w-20 p-0">
                <label className="grid size-16 place-items-center">
                  <Checkbox
                    aria-label="All filters"
                    className="size-8 [&_svg]:size-6!"
                    checked={on === rows.length}
                    indeterminate={on > 1 && on < rows.length}
                    onCheckedChange={() =>
                      onChange({
                        ...settings,
                        hidden:
                          on === rows.length
                            ? rows.map(({ id }) => id).filter((id) => id !== "none")
                            : [],
                      })
                    }
                  />
                </label>
              </TableHead>
              <TableHead className="w-32">Preview</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Film Simulation</TableHead>
              <TableHead>Type</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ id, name, custom, look }) => (
              <TableRow
                key={id}
                className="cursor-pointer"
                onClick={() => setOpen({ id, before: settings })}
              >
                <TableCell className="p-0" onClick={(event) => event.stopPropagation()}>
                  <label className="grid size-16 place-items-center">
                    <Checkbox
                      aria-label={`Guests can pick ${name}`}
                      className="size-8 [&_svg]:size-6!"
                      checked={id === "none" || !hidden.includes(id)}
                      disabled={id === "none"} // the photo without a filter is always offered
                      onCheckedChange={(shown) => show(id, shown)}
                    />
                  </label>
                </TableCell>
                <TableCell className="py-2">
                  <LookThumbnail photo={photo} look={look} />
                </TableCell>
                <TableCell className="py-2">
                  {/* For the keyboard and screen readers. Its click reaches the row. */}
                  <button
                    type="button"
                    className="h-16 w-full min-w-16 rounded-md text-left font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    {name || "No name"}
                  </button>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {custom ? FILMS[custom.film].name : "–"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {custom ? "Custom" : "Built in"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {open && (
        <FilterDialog
          id={open.id}
          custom={custom}
          brightness={brightness}
          photoId={photoId}
          shown={open.id === "none" || !hidden.includes(open.id)}
          saving={saving}
          error={error}
          onShow={(shown) => show(open.id, shown)}
          onChange={change}
          onDelete={() => remove(open.id)}
          onCancel={() => {
            onChange(open.before);
            setOpen(null);
          }}
          onSave={async () => {
            if (await onSave()) setOpen(null);
          }}
        />
      )}
    </div>
  );
}
