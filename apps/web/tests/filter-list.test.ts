import { expect, test } from "vitest";
import {
  addFilter,
  allFilterIds,
  changeFilter,
  isShown,
  removeFilter,
  showAllFilters,
  showFilter,
} from "@/features/filters/lib/filter-list";
import type { BoothLook } from "@/features/filters/types/look";

const empty: BoothLook = { brightness: 0, filters: [], hidden: [], default_filter: "none" };
const { id, change } = addFilter(empty);
const look: BoothLook = { ...empty, ...change };

test("a new filter is offered to guests", () => {
  expect(allFilterIds(look)).toContain(id);
  expect(isShown(look, id)).toBe(true);
});

test("a filter can be hidden and shown", () => {
  const hidden = { ...look, ...showFilter(look, id, false) };
  expect(isShown(hidden, id)).toBe(false);
  expect(isShown({ ...hidden, ...showFilter(hidden, id, true) }, id)).toBe(true);
});

test("the photo without a filter stays when all others are hidden", () => {
  const none = { ...look, ...showAllFilters(look, false) };
  expect(none.hidden).not.toContain("none");
  expect(allFilterIds(look).filter((other) => isShown(none, other))).toEqual(["none"]);
});

test("the photo without a filter stays even if the settings hide it", () => {
  expect(isShown({ hidden: ["none"] }, "none")).toBe(true);
});

test("a change reaches only its own filter", () => {
  const second = addFilter(look);
  const two = { ...look, ...second.change };
  const { filters } = { ...two, ...changeFilter(two, id, { name: "Party" }) };
  expect(filters.map(({ name }) => name)).toEqual(["Party", "Custom 2"]);
});

test("a removed filter leaves nothing behind", () => {
  const hidden = { ...look, ...showFilter(look, id, false) };
  expect({ ...hidden, ...removeFilter(hidden, id) }).toEqual(empty);
});
