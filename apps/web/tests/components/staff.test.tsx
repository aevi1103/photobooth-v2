import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { PinPad } from "@/features/staff/components/pin-pad";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
async function enter(pin: string) {
  for (const digit of pin) press(digit);
  await act(async () => press("Enter"));
}

function openPad(answer: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(answer));
  const onSignedIn = vi.fn();
  render(<PinPad onSignedIn={onSignedIn} onLeave={() => {}} />);
  return onSignedIn;
}

test("the right PIN opens the staff screen", async () => {
  const onSignedIn = openPad(async () => new Response(null, { status: 204 }));
  await enter("2468");
  expect(onSignedIn).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith("/api/staff/login", {
    method: "POST",
    body: JSON.stringify({ pin: "2468" }),
  });
});

test("a wrong PIN is explained and cleared", async () => {
  const onSignedIn = openPad(async () => Response.json({ retryAfter: 0 }, { status: 401 }));
  await enter("1111");
  expect(screen.getByRole("alert")).toHaveTextContent("Wrong PIN");
  expect(screen.getByLabelText("0 digits entered")).toBeInTheDocument();
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("a locked pad counts down and then works again", async () => {
  vi.useFakeTimers();
  openPad(async () => Response.json({ retryAfter: 3 }, { status: 429 }));
  await enter("1111");
  for (const left of [3, 2, 1]) {
    expect(screen.getByRole("alert")).toHaveTextContent(`Too many tries. Wait ${left} seconds.`);
    expect(screen.getByRole("button", { name: "1" })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1_000));
  }
  expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  expect(screen.getByRole("button", { name: "1" })).toBeEnabled();
});

test("says so when the booth does not answer", async () => {
  openPad(async () => {
    throw new Error("offline");
  });
  await enter("1111");
  expect(screen.getByRole("alert")).toHaveTextContent("The booth is not answering. Try again.");
});
