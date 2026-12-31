import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { StoreProvider } from "@/components/store-provider";
import type { ListedEvent } from "@/features/event/types/event";
import { GalleryScreen } from "@/features/gallery/components/gallery-screen";
import { createGalleryStore, GalleryStoreContext } from "@/features/gallery/stores/gallery-store";
import type { Photo } from "@/features/gallery/types/photo";
import type { Sharing } from "@/features/gallery/types/sharing";
import { useSessionStore } from "@/stores/session-store";

const wedding: ListedEvent = {
  id: "wedding",
  title: "Ana & Ben",
  date: "2027-01-10",
  details: "",
  image: null,
  photos: 1,
  current: true,
};
const party = { ...wedding, id: "party", title: "Party", current: false };
const photo = (id: string, event_id: string | null, minute: number): Photo => ({
  id,
  event_id,
  created_at: `2027-01-10T18:0${minute}:00+00:00`,
  kind: "guest",
  filter: null,
  width: 3,
  height: 2,
});
const photos = [photo("a", "wedding", 1), photo("b", "wedding", 2), photo("c", null, 3)];
const online: Sharing = {
  configured: true,
  online: true,
  error: null,
  shares: [],
  photos: { a: "uploaded", b: "waiting" },
};

async function open(sharing: Partial<Sharing> = {}, answer?: (path: string) => Response) {
  const answers: Record<string, unknown> = {
    "/api/staff/gallery": photos,
    "/api/staff/events": [wedding, party],
    "/api/staff/sharing": { ...online, ...sharing },
  };
  const fetch = vi.fn(async (path: string, init?: RequestInit) =>
    init?.method === "GET"
      ? Response.json(answers[path])
      : (answer?.(path) ?? new Response(null, { status: 204 })),
  );
  vi.stubGlobal("fetch", fetch);
  render(
    <StoreProvider context={GalleryStoreContext} create={createGalleryStore}>
      <GalleryScreen onLeave={vi.fn()} />
    </StoreProvider>,
  );
  await waitFor(() => expect(tile("a")).not.toBeNull());
  const sent = () =>
    fetch.mock.calls
      .filter(([, init]) => init?.method !== "GET")
      .map(([path, init]) => [init?.method, path, init?.body && JSON.parse(String(init.body))]);
  return { sent };
}

const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const tile = (id: string) => document.querySelector(`[data-id="${id}"]`)!;
const select = (id: string) =>
  userEvent.click(within(tile(id) as HTMLElement).getByRole("checkbox"));
const chooseEvent = async (scope: HTMLElement, name: string | RegExp) => {
  await userEvent.click(within(scope).getByRole("combobox", { name: "Event" }));
  await userEvent.click(await screen.findByRole("option", { name }));
};

test("opens on the current event and shows what is in the cloud", async () => {
  await open();
  expect(tile("c")).toBeNull();
  expect(screen.getByText("Online · 1 of 2 shared photos uploaded")).toBeVisible();
  expect(within(tile("a") as HTMLElement).getByText("Uploaded")).toBeInTheDocument();
  expect(within(tile("b") as HTMLElement).getByText("Waiting")).toBeInTheDocument();
  await chooseEvent(document.body, "No event");
  expect(tile("a")).toBeNull();
  expect(tile("c")).not.toBeNull();
});

test("picked photos move to the chosen event, then upload", async () => {
  const { sent } = await open();
  expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  await select("a");
  await press("Upload");
  const dialog = screen.getByRole("dialog");
  await chooseEvent(dialog, /Party/);
  await userEvent.click(within(dialog).getByRole("button", { name: "Upload" }));
  expect(sent()).toEqual([
    ["PUT", "/api/staff/photos/event", { ids: ["a"], event_id: "party" }],
    ["PUT", "/api/staff/photos/cloud", { ids: ["a"], cloud: "upload" }],
  ]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("2 photos")).toBeVisible();
});

test("a failed move uploads nothing and keeps the choice", async () => {
  const { sent } = await open({}, () =>
    Response.json({ message: "No such event." }, { status: 404 }),
  );
  await select("a");
  await press("Upload");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Upload" }));
  expect(await screen.findByText("No such event.")).toBeVisible();
  expect(sent()).toHaveLength(1);
});

test("Remove from cloud takes only the picked photos", async () => {
  const { sent } = await open();
  await press("Select all");
  await select("b");
  await press("Remove from cloud");
  expect(sent()).toEqual([["PUT", "/api/staff/photos/cloud", { ids: ["a"], cloud: "leave-out" }]]);
});

test("sharing an event shows its link once", async () => {
  const url = "https://gallery.example/g/token";
  const { sent } = await open({}, () => Response.json({ url }));
  await press("Share event");
  await press("30 days");
  await press("Make link");
  expect(await screen.findByRole("textbox", { name: "Link" })).toHaveValue(url);
  expect(screen.getByRole("img", { name: "QR code of the link" })).toBeInTheDocument();
  expect(sent()).toEqual([["POST", "/api/staff/events/wedding/share", { days: 30 }]]);
});

test("turning a link off needs a second press", async () => {
  const shares = [{ event_id: "wedding", expires_at: "2027-01-17T18:00:00+00:00", opened: true }];
  const { sent } = await open({ shares });
  expect(screen.getByText(/^Shared until .* · opened$/)).toBeVisible();
  await press("Turn off");
  expect(sent()).toEqual([]);
  await press("Press again to turn off");
  expect(sent()).toEqual([["DELETE", "/api/staff/events/wedding/share", undefined]]);
});

test("offline, links and QR codes are off but uploads can wait", async () => {
  await open({ online: false });
  expect(screen.getByRole("button", { name: "Share event" })).toBeDisabled();
  expect(screen.getByText("Sharing needs the internet.")).toBeVisible();
  await select("a");
  expect(screen.getByRole("button", { name: "Upload" })).toBeEnabled();
  fireEvent.contextMenu(tile("a").firstElementChild!);
  expect(await screen.findByRole("menuitem", { name: "Print" })).toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "QR code" })).toBeNull();
});

test("the menu belongs to the pressed photo and does not open between photos", async () => {
  const { sent } = await open({}, () => Response.json({ url: "https://gallery.example/g/one" }));
  fireEvent.contextMenu(tile("a").parentElement!);
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.contextMenu(tile("b").firstElementChild!);
  expect(await screen.findByRole("menuitem", { name: "Download" })).toHaveAttribute(
    "href",
    "/api/photos/b/original",
  );
  expect(screen.queryByRole("menuitem", { name: "Share" })).toBeNull();
  await userEvent.click(screen.getByRole("menuitem", { name: "QR code" }));
  expect(await screen.findByRole("textbox", { name: "Link" })).toBeInTheDocument();
  expect(sent()).toEqual([["POST", "/api/staff/photos/b/share", undefined]]);
});

test("without the sharing settings the gallery still shows photos", async () => {
  await open({ configured: false, online: false, photos: {} });
  await select("a");
  expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Move to event" })).toBeEnabled();
  expect(screen.getByText("Sharing is not set up. See the README.")).toBeVisible();
});

test("a finished session asks for the PIN", async () => {
  await open({}, () => new Response(null, { status: 401 }));
  await press("Share event");
  await press("Make link");
  expect(useSessionStore.getState().access).toBe("signed-out");
});
