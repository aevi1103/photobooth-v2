import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@/features/booth/constants/default-settings";
import { Staff } from "@/features/staff/components/staff";
import { StaffGallery } from "@/features/staff/components/staff-gallery";
import { useSessionStore } from "@/stores/session-store";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const STATUS = {
  connected: true,
  battery: 80,
  warnings: [],
  free_bytes: 1e11,
  storage_low: false,
  photo_count: 0,
  last_error: null,
};
const ANSWERS: Record<string, unknown> = {
  "/api/staff/status": STATUS,
  "/api/staff/photos": [],
  "/api/staff/settings": { settings: DEFAULT_SETTINGS, choices: {} },
};

const signedIn = () => new Response(null, { status: 204 });
const answer = async (path: string) =>
  path === "/api/staff/login" ? signedIn() : Response.json(ANSWERS[path]);
const pinTitle = () => screen.findByRole("heading", { name: "Staff PIN" });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function enterPin() {
  press("2");
  press("Enter");
}

test("the staff screen asks for the PIN on every visit and drops unsaved changes", async () => {
  vi.stubGlobal("fetch", answer);
  const visit = render(<Staff />);
  await pinTitle();
  enterPin();
  await screen.findByRole("heading", { name: "Photos" });
  press("Guests");
  press("Countdown");
  await screen.findByRole("group", { name: "Countdown" });
  press("Countdown: longer");
  expect(await screen.findByRole("button", { name: "Undo" })).toBeVisible();
  visit.unmount();

  render(<Staff />);
  await pinTitle();
  enterPin();
  await screen.findByRole("heading", { name: "Photos" });
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("a PIN that is accepted after staff left signs nobody in", async () => {
  let accept = () => {};
  const accepted = new Promise<Response>((resolve) => {
    accept = () => resolve(signedIn());
  });
  vi.stubGlobal("fetch", () => accepted);
  const visit = render(<Staff />);
  enterPin();
  visit.unmount();
  await act(async () => accept());
  expect(useSessionStore.getState().access).toBe("unknown");
});

test("the gallery asks for the PIN only once the session has ended", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));
  render(<StaffGallery />);
  expect(screen.getByRole("heading", { name: "Gallery" })).toBeVisible();
  await pinTitle();
});

async function enter(pin: string) {
  for (const digit of pin) press(digit);
  await act(async () => press("Enter"));
}

test("the PIN from .env must be changed before the staff screen opens", async () => {
  const sent: unknown[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path === "/api/staff/login") return Response.json({ code: "change_pin" });
    if (path !== "/api/staff/pin") return answer(path);
    sent.push(JSON.parse(String(init?.body)));
    return sent.length === 1
      ? Response.json({ message: "This is the PIN from the .env file." }, { status: 400 })
      : signedIn();
  });
  render(<Staff />);
  await enter("1234");
  expect(screen.getByRole("heading", { name: "Choose a new staff PIN" })).toBeVisible();
  expect(useSessionStore.getState().access).toBe("unknown");

  await enter("123");
  expect(screen.getByRole("alert")).toHaveTextContent("Use 4 to 12 digits.");
  await enter("9753");
  await enter("9754");
  expect(screen.getByRole("alert")).toHaveTextContent("The two PINs are different.");
  expect(sent).toEqual([]);

  await enter("1234");
  await enter("1234");
  expect(screen.getByRole("alert")).toHaveTextContent("This is the PIN from the .env file.");
  await enter("9753");
  await enter("9753");
  expect(sent.at(-1)).toEqual({ current: "1234", pin: "9753" });
  expect(await screen.findByRole("heading", { name: "Photos" })).toBeVisible();
});
