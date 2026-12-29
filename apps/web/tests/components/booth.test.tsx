import { act, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { expect, test, vi } from "vitest";
import { Capturing } from "@/features/booth/components/capturing";
import { Countdown } from "@/features/booth/components/countdown";
import { DoneScreen } from "@/features/booth/components/done-screen";

const second = () => act(() => vi.advanceTimersByTime(1_000));

test("one photo is asked for, even if React mounts the screen twice", async () => {
  const fetch = vi.fn(async () => new Response());
  vi.stubGlobal("fetch", fetch);
  const dispatch = vi.fn();
  render(
    <StrictMode>
      <Capturing id="photo-1" dispatch={dispatch} />
    </StrictMode>,
  );
  await vi.waitFor(() => expect(dispatch).toHaveBeenCalled());
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith("/api/capture", {
    method: "POST",
    body: JSON.stringify({ id: "photo-1" }),
  });
  expect(dispatch).toHaveBeenCalledWith({ type: "CAPTURED", nextId: expect.any(String) });
});

test("a refused photo and a lost connection both count as failed", async () => {
  for (const answer of [
    async () => new Response(null, { status: 503 }),
    async () => {
      throw new Error("offline");
    },
  ]) {
    vi.stubGlobal("fetch", answer);
    const dispatch = vi.fn();
    render(<Capturing id="photo-1" dispatch={dispatch} />);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledWith({ type: "CAPTURE_FAILED" }));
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
  const { container } = render(<DoneScreen image="party" onDone={() => {}} />);
  const image = container.querySelector("img")!;
  expect(image).toHaveAttribute("src", "/api/event-image/party");
  act(() => {
    image.dispatchEvent(new Event("error"));
  });
  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByRole("heading", { name: "Thank you!" })).toBeVisible();
});
