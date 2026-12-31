import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { StoreProvider } from "@/components/store-provider";
import { StaffSidebar } from "@/features/staff/components/staff-sidebar";
import type { StaffPageName } from "@/features/staff/constants/pages";
import { hasProblem } from "@/features/staff/lib/has-problem";
import {
  createDashboardStore,
  DashboardStoreContext,
} from "@/features/staff/stores/dashboard-store";
import type { Status } from "@/features/staff/types/staff";

beforeEach(() => localStorage.clear());

function open(page: StaffPageName, problem = false) {
  const store = createDashboardStore();
  store.setState({ page, unreachable: problem });
  render(
    <StoreProvider context={DashboardStoreContext} create={() => store}>
      <StaffSidebar />
    </StoreProvider>,
  );
  const names = within(screen.getByRole("navigation"))
    .getAllByRole("button")
    .map((button) => button.textContent);
  return { store, names };
}

test("only the group of the current page is open", () => {
  const { names } = open("Orientation");
  expect(names).toEqual(["Booth", "Camera", "Exposure", "Orientation", "Guests", "Event"]);
  expect(screen.getByRole("button", { name: "Camera" })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: "Guests" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { current: "page" })).toHaveTextContent("Orientation");
});

test("a closed group opens its first page, the open one keeps its page", () => {
  const { store } = open("Orientation");
  fireEvent.click(screen.getByRole("button", { name: "Camera" }));
  expect(store.getState().page).toBe("Orientation");
  fireEvent.click(screen.getByRole("button", { name: "Guests" }));
  expect(store.getState().page).toBe("Capture mode");
  fireEvent.click(screen.getByRole("button", { name: "Camera" }));
  expect(store.getState().page).toBe("Exposure");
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
  open("Photos");
  const compact = screen.getByRole("checkbox", { name: "Compact" });
  expect(compact).not.toBeChecked();
  fireEvent.click(compact);
  expect(compact).toBeChecked();
  expect(createDashboardStore().getState().compact).toBe(true);
});

test("compact mode works where the browser stores nothing", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const refuse = () => {
    throw new Error("denied");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, clear: () => {} });
  const store = createDashboardStore();
  expect(store.getState().compact).toBe(false);
  store.getState().changeCompact(true);
  expect(store.getState().compact).toBe(true);
});
