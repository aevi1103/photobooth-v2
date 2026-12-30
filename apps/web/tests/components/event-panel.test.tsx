import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { EventPanel } from "@/features/event/components/event-panel";
import type { ListedEvent } from "@/features/event/types/event";

const wedding: ListedEvent = {
  id: "wedding",
  title: "Ana & Ben",
  date: "2027-01-10",
  details: "",
  image: null,
  photos: 0,
  current: false,
};
const party = { ...wedding, id: "party", title: "Party", photos: 3, current: true };

async function open(events: ListedEvent[], answer?: (init: RequestInit) => Response) {
  const fetch = vi.fn(async (_path: string, init: RequestInit) =>
    init.method === "GET" ? Response.json(events) : answer!(init),
  );
  vi.stubGlobal("fetch", fetch);
  const onCurrent = vi.fn();
  const onSignedOut = vi.fn();
  render(<EventPanel onCurrent={onCurrent} onSignedOut={onSignedOut} />);
  await screen.findByText(events.length ? events[0].title : "No events yet");
  return { fetch, onCurrent, onSignedOut };
}

const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

test("staff add an event ahead of time", async () => {
  const { fetch, onCurrent } = await open([], () => Response.json(wedding));
  await press("Add event");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  await userEvent.type(screen.getByLabelText("Name"), "Ana & Ben");
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2027-01-10" } });
  await press("Save");
  expect(fetch).toHaveBeenCalledWith("/api/staff/events", {
    method: "POST",
    body: JSON.stringify({ title: "Ana & Ben", date: "2027-01-10", details: "", image: null }),
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onCurrent).not.toHaveBeenCalled();
});

test("using an event shows it to the rest of the staff screen", async () => {
  const used = { ...wedding, current: true };
  const { fetch, onCurrent } = await open([wedding, party], () => Response.json(used));
  expect(within(screen.getByRole("row", { name: /Party/ })).getByText("Current")).toBeVisible();
  await press("Use this event");
  expect(fetch).toHaveBeenCalledWith("/api/staff/events/wedding/current", expect.anything());
  expect(onCurrent).toHaveBeenCalledWith(used);
});

test("without a current event, guests see no event", async () => {
  const { onCurrent } = await open([party], () => Response.json({ ...party, current: false }));
  await press("Stop using");
  expect(onCurrent).toHaveBeenCalledWith({ id: null, title: "", details: "", image: null });
});

test("only an unused event can be deleted, and only with a second press", async () => {
  const { fetch } = await open([wedding, party], () => new Response(null, { status: 204 }));
  await press("Edit Party");
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  await press("Cancel");
  await press("Edit Ana & Ben");
  await press("Delete");
  expect(fetch).toHaveBeenCalledTimes(1);
  await press("Press again to delete");
  expect(fetch).toHaveBeenCalledWith("/api/staff/events/wedding", expect.anything());
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a refused change is explained and keeps what was typed", async () => {
  await open([wedding], () =>
    Response.json({ message: "A photo is being taken." }, { status: 409 }),
  );
  await press("Edit Ana & Ben");
  await userEvent.type(screen.getByLabelText("Name"), "!");
  await press("Save");
  expect(await screen.findByText("A photo is being taken.")).toBeVisible();
  expect(screen.getByLabelText("Name")).toHaveValue("Ana & Ben!");
});

test("a finished session asks for the PIN again", async () => {
  const { onSignedOut } = await open([wedding], () => new Response(null, { status: 401 }));
  await press("Use this event");
  expect(onSignedOut).toHaveBeenCalledOnce();
});
