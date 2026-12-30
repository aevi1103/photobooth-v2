import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { StaffSidebar } from "@/features/staff/components/staff-sidebar";
import type { StaffPageName } from "@/features/staff/constants/pages";
import { useCompact } from "@/features/staff/hooks/use-compact";
import { hasProblem } from "@/features/staff/lib/has-problem";
import type { Status } from "@/features/staff/types/staff";

beforeEach(() => localStorage.clear());

function open(page: StaffPageName, problem = false) {
  const onOpen = vi.fn();
  const onCompact = vi.fn();
  render(
    <StaffSidebar
      page={page}
      problem={problem}
      compact={false}
      onOpen={onOpen}
      onCompact={onCompact}
    />,
  );
  const names = within(screen.getByRole("navigation"))
    .getAllByRole("button")
    .map((button) => button.textContent);
  return { onOpen, onCompact, names };
}

test("only the group of the current page is open", () => {
  const { names } = open("Orientation");
  expect(names).toEqual(["Booth", "Camera", "Exposure", "Orientation", "Guests", "Event"]);
  expect(screen.getByRole("button", { name: "Camera" })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: "Guests" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { current: "page" })).toHaveTextContent("Orientation");
});

test("a closed group opens its first page, the open one keeps its page", () => {
  const { onOpen } = open("Orientation");
  fireEvent.click(screen.getByRole("button", { name: "Camera" }));
  expect(onOpen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Guests" }));
  fireEvent.click(screen.getByRole("button", { name: "Exposure" }));
  expect(onOpen.mock.calls).toEqual([["Capture mode"], ["Exposure"]]);
});

test("a problem is marked on the group and on the page that explains it", () => {
  open("Photos", true);
  const marked = screen.getAllByRole("button", { name: /has a problem/ });
  expect(marked.map((button) => button.textContent)).toEqual([
    "Boothhas a problem",
    "Statushas a problem",
  ]);
});

test("a problem is anything that staff should look at", () => {
  const fine: Status = {
    connected: true,
    model: "X-T3",
    battery: 80,
    warnings: [],
    free_bytes: 1e11,
    storage_low: false,
    photo_count: 0,
    last_error: null,
  };
  expect(hasProblem(fine, false)).toBe(false);
  expect(hasProblem(null, false)).toBe(false);
  expect(hasProblem(null, true)).toBe(true);
  expect(hasProblem(fine, true)).toBe(true);
  for (const change of [{ connected: false }, { storage_low: true }, { warnings: ["Self-timer"] }])
    expect(hasProblem({ ...fine, ...change }, false)).toBe(true);
});

test("the booth remembers compact mode", () => {
  const { onCompact } = open("Photos");
  fireEvent.click(screen.getByRole("checkbox", { name: "Compact" }));
  expect(onCompact.mock.calls[0][0]).toBe(true);

  const { result } = renderHook(() => useCompact());
  expect(result.current.compact).toBe(false);
  act(() => result.current.changeCompact(true));
  expect(result.current.compact).toBe(true);
  expect(renderHook(() => useCompact()).result.current.compact).toBe(true);
});

test("compact mode works where the browser stores nothing", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const refuse = () => {
    throw new Error("denied");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, clear: () => {} });
  const { result } = renderHook(() => useCompact());
  expect(result.current.compact).toBe(false);
  act(() => result.current.changeCompact(true));
  expect(result.current.compact).toBe(true);
});
