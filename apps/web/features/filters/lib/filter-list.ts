import { FILTERS } from "../constants/filters";
import type { BoothLook, CustomFilter } from "../types/look";
import { newFilter } from "./look";

const ORIGINAL_ID = "none";

export const allFilterIds = ({ filters }: Pick<BoothLook, "filters">) =>
  [...FILTERS, ...filters].map(({ id }) => id);

/** Guests can always pick the photo without a filter. */
export const isAlwaysShown = (id: string) => id === ORIGINAL_ID;
export const isShown = ({ hidden }: Pick<BoothLook, "hidden">, id: string) =>
  isAlwaysShown(id) || !hidden.includes(id);

export function showFilter({ hidden }: BoothLook, id: string, shown: boolean): Partial<BoothLook> {
  return { hidden: shown ? hidden.filter((other) => other !== id) : [...hidden, id] };
}

/** Also turns it on: guests cannot start with a filter that is off. */
export function setDefaultFilter(look: BoothLook, id: string): Partial<BoothLook> {
  return { ...showFilter(look, id, true), default_filter: id };
}

export function showAllFilters(look: BoothLook, shown: boolean): Partial<BoothLook> {
  return { hidden: shown ? [] : allFilterIds(look).filter((id) => !isAlwaysShown(id)) };
}

export function changeFilter(
  { filters }: BoothLook,
  id: string,
  part: Partial<CustomFilter>,
): Partial<BoothLook> {
  return {
    filters: filters.map((filter) => (filter.id === id ? { ...filter, ...part } : filter)),
  };
}

export function removeFilter({ filters, hidden }: BoothLook, id: string): Partial<BoothLook> {
  return {
    filters: filters.filter((filter) => filter.id !== id),
    hidden: hidden.filter((other) => other !== id),
  };
}

export function addFilter({ filters }: BoothLook) {
  const filter = newFilter(filters);
  return { id: filter.id, change: { filters: [...filters, filter] } };
}
