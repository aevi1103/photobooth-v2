import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { expect, test, vi } from "vitest";
import { StoreProvider } from "@/components/store-provider";
import { Capturing } from "@/features/booth/components/capturing";
import { Countdown } from "@/features/booth/components/countdown";
import { DoneScreen } from "@/features/booth/components/done-screen";
import { DEFAULT_SETTINGS } from "@/features/booth/constants/default-settings";
import { BoothStoreContext, createBoothStore } from "@/features/booth/stores/booth-store";

function capturing(strict = false) {
  const store = createBoothStore(DEFAULT_SETTINGS);
  store.getState().dispatch({ type: "START", id: "photo-1", shots: 1 });
  store.getState().dispatch({ type: "COUNTDOWN_DONE" });
  render(
    <StoreProvider context={BoothStoreContext} create={() => store}>
      <Capturing id="photo-1" />
    </StoreProvider>,
    { reactStrictMode: strict },
  );
  return () => store.getState().screen;
}

const second = () => act(() => vi.advanceTimersByTime(1_000));

test("one photo is asked for, even if React mounts the screen twice", async () => {
  const fetch = vi.fn(async () => new Response());
  vi.stubGlobal("fetch", fetch);
  const shown = capturing(true);
  await vi.waitFor(() => expect(shown()).toMatchObject({ name: "review", ids: ["photo-1"] }));
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith("/api/capture", {
    method: "POST",
    body: JSON.stringify({ id: "photo-1" }),
  });
});

test("a refused photo and a lost connection both count as failed", async () => {
  for (const answer of [
    async () => new Response(null, { status: 503 }),
    async () => {
      throw new Error("offline");
    },
  ]) {
    vi.stubGlobal("fetch", answer);
    const shown = capturing();
    await vi.waitFor(() => expect(shown().name).toBe("failed"));
  }
});

test("the countdown shows each second and finishes once", () => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const onDone = vi.fn();
  render(
    <StrictMode>
      <Countdown from={3} label="Photo 1 of 3" onDone={onDone} />
    </StrictMode>,
  );
  for (const shown of ["3", "2", "1"]) {
    expect(screen.getByRole("timer")).toHaveTextContent(shown);
    expect(onDone).not.toHaveBeenCalled();
    second();
  }
  second();
  expect(onDone).toHaveBeenCalledOnce();
});

test("a countdown that leaves the screen takes no photo", () => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const onDone = vi.fn();
  render(<Countdown from={3} onDone={onDone} />).unmount();
  vi.advanceTimersByTime(10_000);
  expect(onDone).not.toHaveBeenCalled();
});

test("the thank you screen shows the event image, and does without a broken one", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ url: null }));
  const { container } = render(<DoneScreen id="photo-1" image="party" onDone={() => {}} />);
  const image = container.querySelector("img")!;
  expect(image).toHaveAttribute("src", "/api/event-image/party");
  act(() => {
    image.dispatchEvent(new Event("error"));
  });
  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByRole("heading", { name: "Thank you!" })).toBeVisible();
});

test("a guest with a link gets a code, and time to scan it", async () => {
  const fetch = vi.fn(async () => Response.json({ url: "https://gallery.example/p/token" }));
  vi.stubGlobal("fetch", fetch);
  const onDone = vi.fn();
  render(<DoneScreen id="photo-1" image={null} onDone={onDone} />);
  expect(await screen.findByTitle("QR code of your photo")).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/photos/photo-1/guest-link", {
    method: "POST",
  });
  expect(screen.getByRole("timer")).toHaveTextContent("Next photo in 30");
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(onDone).toHaveBeenCalledOnce();
});

test("without a link the guest is only thanked", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const answers = [
    async () => Response.json({ url: null }),
    async () => new Response(null, { status: 503 }),
    async () => {
      throw new Error("offline");
    },
  ];
  for (const answer of answers) {
    const fetch = vi.fn(answer);
    vi.stubGlobal("fetch", fetch);
    const { unmount } = render(<DoneScreen id="photo-1" image={null} onDone={() => {}} />);
    await act(async () => {
      await fetch.mock.results[0].value.catch(() => {});
    });
    expect(screen.getByRole("timer")).toHaveTextContent("Next photo in 5");
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
  }
});

test("a picture that was not saved asks for no link", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<DoneScreen id={null} image={null} onDone={() => {}} />);
  expect(fetch).not.toHaveBeenCalled();
});
