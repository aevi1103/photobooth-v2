import { TableCell, TableRow } from "@/components/ui/table";
import { FILMS } from "../constants/film-simulations";
import { isAlwaysShown } from "../lib/filter-list";
import { findFilter, withBrightness } from "../lib/look";
import type { LookPicture } from "../lib/photo-picture";
import type { CustomFilter } from "../types/look";
import { FilterCheckbox } from "./filter-checkbox";
import { LookThumbnail } from "./look-thumbnail";

type Props = {
  id: string;
  customFilters: CustomFilter[];
  brightness: number;
  picture: LookPicture | null;
  shown: boolean;
  onShow: (shown: boolean) => void;
  onOpen: () => void;
};

export function FilterRow(props: Props) {
  const { id, customFilters, brightness, picture, shown, onShow, onOpen } = props;
  const filter = findFilter(id, customFilters);
  const custom = customFilters.find((other) => other.id === id);
  return (
    <TableRow className="cursor-pointer" onClick={onOpen}>
      <TableCell className="p-0" onClick={(event) => event.stopPropagation()}>
        <FilterCheckbox
          aria-label={`Guests can pick ${filter.name}`}
          checked={shown}
          disabled={isAlwaysShown(id)}
          onCheckedChange={onShow}
        />
      </TableCell>
      <TableCell className="py-2">
        <LookThumbnail picture={picture} look={withBrightness(filter, brightness)} />
      </TableCell>
      <TableCell className="py-2">
        <button
          type="button"
          className="h-16 w-full min-w-16 rounded-md text-left font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {filter.name || "No name"}
        </button>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {custom ? FILMS[custom.film].name : "–"}
      </TableCell>
      <TableCell className="text-muted-foreground">{custom ? "Custom" : "Built in"}</TableCell>
    </TableRow>
  );
}
