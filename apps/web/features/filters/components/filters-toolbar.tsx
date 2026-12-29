import { Plus } from "lucide-react";
import { Choice } from "@/components/choice";
import { Button } from "@/components/ui/button";
import { allFilterIds } from "../lib/filter-list";
import { defaultFilter, guestFilters } from "../lib/look";
import type { BoothLook } from "../types/look";

const MAX_FILTERS = 20;

type Props = {
  look: BoothLook;
  onChange: (part: Partial<BoothLook>) => void;
  onAdd: () => void;
};

export function FiltersToolbar({ look, onChange, onAdd }: Props) {
  const offered = guestFilters(look);
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="w-72">
        <Choice
          name="Default filter"
          value={defaultFilter(look)}
          options={Object.fromEntries(offered.map(({ id, name }) => [id, name || "No name"]))}
          onChange={(id) => onChange({ default_filter: id })}
        />
      </div>
      <p className="mr-auto flex h-16 items-center text-xl text-muted-foreground">
        {offered.length} of {allFilterIds(look).length} filters on
      </p>
      {look.filters.length < MAX_FILTERS && (
        <Button variant="secondary" className="h-16 px-6 text-xl" onClick={onAdd}>
          <Plus aria-hidden />
          Add filter
        </Button>
      )}
    </div>
  );
}
