"use client";

import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useResource } from "@/hooks/use-resource";
import {
  allFilterIds,
  isShown,
  removeFilter,
  setDefaultFilter,
  showAllFilters,
  showFilter,
} from "../lib/filter-list";
import { defaultFilter } from "../lib/look";
import { loadPhotoPicture } from "../lib/photo-picture";
import type { BoothLook } from "../types/look";
import { FilterCheckbox } from "./filter-checkbox";
import { FilterRow } from "./filter-row";

const PICTURE_WIDTH = 480;
const TOOLTIP_DELAY_MS = 300;

type Props = {
  look: BoothLook;
  photoId: string | undefined;
  onChange: (part: Partial<BoothLook>) => void;
  onOpen: (id: string) => void;
};

export function FilterTable({ look, photoId, onChange, onOpen }: Props) {
  const { value: picture } = useResource(
    async () =>
      photoId
        ? loadPhotoPicture(`/api/photos/${photoId}/original`, {
            resizeWidth: PICTURE_WIDTH,
            resizeQuality: "high",
          })
        : null,
    (loaded) => loaded?.destroy(),
  );
  const ids = allFilterIds(look);
  const shownCount = ids.filter((id) => isShown(look, id)).length;
  const allShown = shownCount === ids.length;

  return (
    <Table className="text-xl">
      <TableHeader className="sticky top-0 z-10 bg-background">
        <TableRow>
          <TableHead className="w-20 p-0">
            <FilterCheckbox
              aria-label="All filters"
              checked={allShown}
              indeterminate={shownCount > 1 && !allShown}
              onCheckedChange={() => onChange(showAllFilters(look, !allShown))}
            />
          </TableHead>
          <TableHead className="w-32">Preview</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Film Simulation</TableHead>
          <TableHead>Type</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TooltipProvider delay={TOOLTIP_DELAY_MS}>
          {ids.map((id) => (
            <FilterRow
              key={id}
              id={id}
              customFilters={look.filters}
              brightness={look.brightness}
              picture={picture}
              shown={isShown(look, id)}
              isDefault={id === defaultFilter(look)}
              onShow={(shown) => onChange(showFilter(look, id, shown))}
              onSetDefault={() => onChange(setDefaultFilter(look, id))}
              onOpen={() => onOpen(id)}
              onDelete={() => onChange(removeFilter(look, id))}
            />
          ))}
        </TooltipProvider>
      </TableBody>
    </Table>
  );
}
